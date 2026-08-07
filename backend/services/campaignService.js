import { randomUUID } from 'crypto';
import { Patient, Deal, EmailLog, Campaign, CampaignTemplate, Workspace } from '../models/index.js';
import { sendCampaignEmail, buildTrackingPixelTag } from './emailService.js';
import { renderMergeTags, buildMergeContext } from './mergeTagService.js';

const BATCH_SIZE = 50;
const BATCH_DELAY_MS = 1000;
const FOLLOW_UP_DELAY_DAYS = 3;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Resolves a Campaign's targetSegment into the actual list of Patients it
 * matches. Shared by both the live "Total Matching Recipients" preview count
 * and the real send, so the two can never drift apart.
 */
export async function resolveSegmentPatients(workspaceId, targetSegment = {}) {
  const {
    tags = [],
    leadStatus = '',
    serviceCategory = '',
    minDaysSinceLastVisit = null,
    excludeBounced = true,
    excludeUnsubscribed = true,
  } = targetSegment;

  const and = [{ workspaceId }, { isActive: true }, { email: { $exists: true, $ne: '' } }];

  if (tags.length) and.push({ tags: { $in: tags } });
  if (excludeUnsubscribed) and.push({ emailUnsubscribed: { $ne: true } });

  if (leadStatus || serviceCategory || minDaysSinceLastVisit != null) {
    const dealFilter = { workspaceId };
    if (leadStatus) dealFilter.stage = leadStatus;
    if (serviceCategory) {
      dealFilter['performedServices.serviceName'] = { $regex: escapeRegExp(serviceCategory), $options: 'i' };
    }
    if (minDaysSinceLastVisit != null) {
      const cutoff = new Date(Date.now() - Number(minDaysSinceLastVisit) * 24 * 60 * 60 * 1000);
      dealFilter.procedureCompletedAt = { $gte: cutoff };
    }
    const matchingPatientIds = await Deal.find(dealFilter).distinct('patientId');
    and.push({ _id: { $in: matchingPatientIds } });
  } else {
    // No stage/service/recency filter set - "Lead Status: Any" means "any
    // patient who currently has an active lead", matching what the Leads
    // Pipeline page shows. Without this, a patient with no active lead at
    // all (already won/lost, or never had one) would still count toward
    // the audience, which is what caused the recipient count to run higher
    // than the visible leads count.
    const activeLeadPatientIds = await Deal.find({ workspaceId, isArchived: false }).distinct('patientId');
    and.push({ _id: { $in: activeLeadPatientIds } });
  }

  if (excludeBounced) {
    const bouncedPatientIds = await EmailLog.find({ workspaceId, bounced: true }).distinct('patientId');
    if (bouncedPatientIds.length) {
      and.push({ _id: { $nin: bouncedPatientIds } });
    }
  }

  return Patient.find({ $and: and }).lean();
}

export async function countSegment(workspaceId, targetSegment) {
  const patients = await resolveSegmentPatients(workspaceId, targetSegment);
  return patients.length;
}

async function sendToPatient({ campaignId, template, patient, workspace }) {
  const trackingId = randomUUID();
  const context = buildMergeContext({ patient, workspace });
  const subject = renderMergeTags(template.subject, context);
  const bodyHtml = renderMergeTags(template.bodyHtml, context);
  const html = `${bodyHtml}${buildTrackingPixelTag(trackingId)}`;

  const log = await EmailLog.create({
    workspaceId: workspace._id,
    patientId: patient._id,
    campaignId: campaignId || null,
    recipientEmail: patient.email,
    subject,
    trackingId,
    sentAt: new Date(),
  });

  try {
    await sendCampaignEmail({ to: patient.email, subject, html, text: stripHtml(bodyHtml), workspace });
    return { bounced: false };
  } catch (err) {
    console.error(`[campaign] send failed for ${patient.email}:`, err.message);
    log.bounced = true;
    await log.save();
    return { bounced: true };
  }
}

/**
 * Sends a campaign to its full resolved segment in batches of BATCH_SIZE,
 * with a short delay between batches to avoid tripping SMTP rate limits.
 * No queue infrastructure (BullMQ/Redis) - this app has none, and a plain
 * in-process batch loop is enough at this scale.
 */
export async function sendCampaign(campaignId, workspaceId) {
  const campaign = await Campaign.findOne({ _id: campaignId, workspaceId }).populate('templateId');
  if (!campaign) throw new Error('Campaign not found');
  if (!campaign.templateId) throw new Error('This campaign\'s template no longer exists');

  const workspace = await Workspace.findById(workspaceId);
  const patients = await resolveSegmentPatients(workspaceId, campaign.targetSegment);

  campaign.status = 'processing';
  campaign.stats.totalRecipients = patients.length;
  campaign.stats.totalSent = 0;
  campaign.stats.totalBounced = 0;
  await campaign.save();

  for (let i = 0; i < patients.length; i += BATCH_SIZE) {
    const batch = patients.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((patient) => sendToPatient({ campaignId: campaign._id, template: campaign.templateId, patient, workspace }))
    );
    for (const result of results) {
      if (result.status === 'fulfilled') {
        campaign.stats.totalSent += 1;
        if (result.value.bounced) campaign.stats.totalBounced += 1;
      }
    }
    // Persisted after every batch (not just at the end) so a client polling
    // GET /campaigns/:id sees the progress bar move in near real time.
    await campaign.save();
    if (i + BATCH_SIZE < patients.length) await sleep(BATCH_DELAY_MS);
  }

  campaign.status = 'completed';
  campaign.sentAt = new Date();
  await campaign.save();

  return campaign;
}

async function getFollowUpTemplate(workspaceId) {
  return CampaignTemplate.findOne({ workspaceId, category: 'nurture', isActive: true }).sort({ createdAt: -1 });
}

/**
 * Sends the automated follow-up for one EmailLog and marks it followUpSent.
 * Shared by the daily cron (queries eligible logs) and the admin's manual
 * "Trigger Instant Follow-Up" button (calls this directly for one log,
 * bypassing the opened/followUpSent/age checks since it's an explicit
 * override).
 */
export async function sendFollowUpForLog(originalLog) {
  const workspace = await Workspace.findById(originalLog.workspaceId);
  const patient = originalLog.patientId?.email ? originalLog.patientId : await Patient.findById(originalLog.patientId);
  if (!patient?.email) {
    originalLog.followUpSent = true;
    await originalLog.save();
    return { sent: false, reason: 'patient_has_no_email' };
  }

  const template = await getFollowUpTemplate(originalLog.workspaceId);
  if (!template) {
    return { sent: false, reason: 'no_nurture_template_configured' };
  }

  const trackingId = randomUUID();
  const context = buildMergeContext({ patient, workspace });
  const subject = renderMergeTags(template.subject, context);
  const bodyHtml = renderMergeTags(template.bodyHtml, context);
  const html = `${bodyHtml}${buildTrackingPixelTag(trackingId)}`;

  const followUpLog = await EmailLog.create({
    workspaceId: originalLog.workspaceId,
    patientId: patient._id,
    campaignId: originalLog.campaignId,
    recipientEmail: patient.email,
    subject,
    trackingId,
    isFollowUp: true,
    sentAt: new Date(),
  });

  try {
    await sendCampaignEmail({ to: patient.email, subject, html, text: stripHtml(bodyHtml), workspace });
  } catch (err) {
    console.error(`[followup] send failed for ${patient.email}:`, err.message);
    followUpLog.bounced = true;
    await followUpLog.save();
  }

  originalLog.followUpSent = true;
  await originalLog.save();

  return { sent: true };
}

/**
 * The daily cron entry point: finds every EmailLog across all workspaces
 * that's old enough, unopened, and hasn't had a follow-up sent yet.
 */
export async function runFollowUpJob() {
  const cutoff = new Date(Date.now() - FOLLOW_UP_DELAY_DAYS * 24 * 60 * 60 * 1000);
  const candidates = await EmailLog.find({
    sentAt: { $lte: cutoff },
    opened: false,
    followUpSent: false,
    isFollowUp: false,
  }).populate('patientId');

  let sentCount = 0;
  for (const log of candidates) {
    try {
      const result = await sendFollowUpForLog(log);
      if (result.sent) sentCount += 1;
    } catch (err) {
      console.error(`[followup-cron] failed for EmailLog ${log._id}:`, err.message);
    }
  }
  return { candidates: candidates.length, sent: sentCount };
}

export default {
  resolveSegmentPatients,
  countSegment,
  sendCampaign,
  sendFollowUpForLog,
  runFollowUpJob,
};
