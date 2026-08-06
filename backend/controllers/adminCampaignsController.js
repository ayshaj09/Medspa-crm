import mongoose from 'mongoose';
import { Campaign, CampaignTemplate, EmailLog } from '../models/index.js';
import { countSegment, sendCampaign, sendFollowUpForLog } from '../services/campaignService.js';

const FOLLOW_UP_DELAY_DAYS = 3;

function toPublicCampaign(c) {
  return {
    id: c._id.toString(),
    title: c.title,
    templateId: c.templateId?._id ? c.templateId._id.toString() : c.templateId?.toString() || null,
    templateName: c.templateId?.name || null,
    targetSegment: c.targetSegment,
    scheduledAt: c.scheduledAt,
    status: c.status,
    stats: c.stats,
    sentAt: c.sentAt,
    createdAt: c.createdAt,
  };
}

function toPublicEmailLog(log) {
  const patient = log.patientId;
  return {
    id: log._id.toString(),
    patientName: patient?.firstName ? `${patient.firstName} ${patient.lastName}`.trim() : 'Unknown patient',
    recipientEmail: log.recipientEmail,
    subject: log.subject,
    sentAt: log.sentAt,
    opened: log.opened,
    openedAt: log.openedAt,
    bounced: log.bounced,
    followUpSent: log.followUpSent,
    isFollowUp: log.isFollowUp,
  };
}

function validateTargetSegment(raw = {}) {
  const errors = [];
  const segment = {
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string' && t.trim()) : [],
    leadStatus: (raw.leadStatus || '').toString(),
    serviceCategory: (raw.serviceCategory || '').toString().trim(),
    minDaysSinceLastVisit:
      raw.minDaysSinceLastVisit === null || raw.minDaysSinceLastVisit === undefined || raw.minDaysSinceLastVisit === ''
        ? null
        : Number(raw.minDaysSinceLastVisit),
    excludeBounced: raw.excludeBounced !== false,
    excludeUnsubscribed: raw.excludeUnsubscribed !== false,
  };
  if (segment.minDaysSinceLastVisit != null && !Number.isFinite(segment.minDaysSinceLastVisit)) {
    errors.push('minDaysSinceLastVisit must be a number');
  }
  return { errors, segment };
}

/**
 * POST /api/admin/campaigns/preview-segment
 * Body: { targetSegment }
 * Powers the "Total Matching Recipients: N Patients" live counter.
 */
export async function previewSegment(req, res, next) {
  try {
    const { errors, segment } = validateTargetSegment(req.body?.targetSegment);
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid segment filters', details: errors });
    }
    const count = await countSegment(req.workspaceId, segment);
    return res.json({ count });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/campaigns
 */
export async function listCampaigns(req, res, next) {
  try {
    const campaigns = await Campaign.find({ workspaceId: req.workspaceId })
      .populate('templateId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ campaigns: campaigns.map(toPublicCampaign) });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/campaigns/:id
 * Used by the frontend to poll send progress after POST /:id/send.
 */
export async function getCampaign(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid campaign id' });
    }
    const campaign = await Campaign.findOne({ _id: id, workspaceId: req.workspaceId }).populate('templateId', 'name');
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    return res.json({ campaign: toPublicCampaign(campaign) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/campaigns
 * Body: { title, templateId, targetSegment, scheduledAt? }
 * Creates in 'draft' status (or 'scheduled' if scheduledAt is set) - use
 * POST /:id/send to actually dispatch it.
 */
export async function createCampaign(req, res, next) {
  try {
    const title = (req.body?.title || '').toString().trim();
    const { templateId, scheduledAt } = req.body || {};

    const errors = [];
    if (!title) errors.push('title is required');
    if (!templateId || !mongoose.isValidObjectId(templateId)) errors.push('a valid templateId is required');

    const { errors: segmentErrors, segment } = validateTargetSegment(req.body?.targetSegment);
    errors.push(...segmentErrors);

    if (errors.length) {
      return res.status(400).json({ error: 'Invalid campaign submission', details: errors });
    }

    const template = await CampaignTemplate.findOne({ _id: templateId, workspaceId: req.workspaceId });
    if (!template) {
      return res.status(404).json({ error: 'Template not found in this workspace' });
    }

    const campaign = await Campaign.create({
      workspaceId: req.workspaceId,
      title,
      templateId,
      targetSegment: segment,
      scheduledAt: scheduledAt || null,
      status: scheduledAt ? 'scheduled' : 'draft',
      createdBy: req.user.id,
    });

    const populated = await campaign.populate('templateId', 'name');
    return res.status(201).json({ campaign: toPublicCampaign(populated) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/campaigns/:id/send
 * Fires the batch send without waiting for it to finish (a full send can
 * take a while at scale) - responds as soon as status flips to 'processing',
 * and the frontend polls GET /:id for live progress until 'completed'.
 */
export async function triggerCampaignSend(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid campaign id' });
    }

    const campaign = await Campaign.findOne({ _id: id, workspaceId: req.workspaceId });
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    if (campaign.status === 'processing' || campaign.status === 'completed') {
      return res.status(400).json({ error: `Campaign is already ${campaign.status}` });
    }

    sendCampaign(id, req.workspaceId).catch((err) => {
      console.error(`[campaigns] send failed for campaign ${id}:`, err);
    });

    campaign.status = 'processing';
    await campaign.save();

    return res.json({ campaign: toPublicCampaign(campaign) });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/campaigns/analytics/summary
 * Powers the top stat cards on the Analytics tab.
 */
export async function getAnalyticsSummary(req, res, next) {
  try {
    const workspaceId = req.workspaceId;
    const [totalSent, totalOpened, totalBounced] = await Promise.all([
      EmailLog.countDocuments({ workspaceId }),
      EmailLog.countDocuments({ workspaceId, opened: true }),
      EmailLog.countDocuments({ workspaceId, bounced: true }),
    ]);

    const cutoff = new Date(Date.now() - FOLLOW_UP_DELAY_DAYS * 24 * 60 * 60 * 1000);
    const followUpQueueCount = await EmailLog.countDocuments({
      workspaceId,
      sentAt: { $lte: cutoff },
      opened: false,
      followUpSent: false,
      isFollowUp: false,
    });

    return res.json({
      totalSent,
      totalOpened,
      totalUnopened: totalSent - totalOpened,
      totalBounced,
      followUpQueueCount,
      followUpDelayDays: FOLLOW_UP_DELAY_DAYS,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/campaigns/email-logs?filter=opened|unopened&search=
 */
export async function listEmailLogs(req, res, next) {
  try {
    const { filter, search } = req.query;
    const query = { workspaceId: req.workspaceId };
    if (filter === 'opened') query.opened = true;
    if (filter === 'unopened') query.opened = false;

    let logs = await EmailLog.find(query)
      .populate('patientId', 'firstName lastName')
      .sort({ sentAt: -1 })
      .limit(500)
      .lean();

    if (search && search.toString().trim()) {
      const needle = search.toString().trim().toLowerCase();
      logs = logs.filter((log) => {
        const patient = log.patientId;
        const name = patient ? `${patient.firstName} ${patient.lastName}`.toLowerCase() : '';
        return name.includes(needle) || log.recipientEmail.toLowerCase().includes(needle);
      });
    }

    return res.json({ logs: logs.map(toPublicEmailLog) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/campaigns/email-logs/:id/follow-up
 * The Analytics tab's manual "Trigger Instant Follow-Up" button.
 */
export async function triggerManualFollowUp(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid email log id' });
    }

    const log = await EmailLog.findOne({ _id: id, workspaceId: req.workspaceId }).populate('patientId');
    if (!log) {
      return res.status(404).json({ error: 'Email log not found' });
    }

    const result = await sendFollowUpForLog(log);
    if (!result.sent) {
      const message =
        result.reason === 'no_nurture_template_configured'
          ? 'No active "nurture" category template is configured yet - add one under Campaign Templates first.'
          : 'This patient has no email on file.';
      return res.status(400).json({ error: message });
    }

    return res.json({ sent: true });
  } catch (err) {
    return next(err);
  }
}

export default {
  previewSegment,
  listCampaigns,
  getCampaign,
  createCampaign,
  triggerCampaignSend,
  getAnalyticsSummary,
  listEmailLogs,
  triggerManualFollowUp,
};
