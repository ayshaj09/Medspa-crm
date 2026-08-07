import { randomUUID } from 'crypto';
import { MarketingSequence, SequenceEnrollment, EmailLog, Patient, Workspace } from '../models/index.js';
import { sendCampaignEmail, buildTrackingPixelTag } from './emailService.js';
import { renderMergeTags, buildMergeContext } from './mergeTagService.js';

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function buildSteps(sequence, enrolledAt) {
  return (sequence.steps || [])
    .slice()
    .sort((a, b) => a.stepNumber - b.stepNumber)
    .map((step) => ({
      stepNumber: step.stepNumber,
      scheduledAt: new Date(enrolledAt.getTime() + step.delayHours * 60 * 60 * 1000),
      status: 'pending',
    }));
}

/**
 * Enrolls a patient into every active sequence matching a trigger event.
 * Idempotent (unique {sequenceId, patientId} index) - re-firing the same
 * event for a patient who's already enrolled is a silent no-op, not a
 * duplicate drip. Called fire-and-forget from the 3 real trigger points:
 * public intake submission, a lead's scheduledAt being set, and a
 * practitioner marking a procedure complete.
 */
export async function enrollForTrigger(workspaceId, triggerEvent, { patient, deal }) {
  if (!patient?._id) return;

  const sequences = await MarketingSequence.find({ workspaceId, triggerEvent, isActive: true });
  if (!sequences.length) return;

  const enrolledAt = new Date();

  for (const sequence of sequences) {
    try {
      const enrollment = await SequenceEnrollment.findOneAndUpdate(
        { sequenceId: sequence._id, patientId: patient._id },
        {
          $setOnInsert: {
            workspaceId,
            sequenceId: sequence._id,
            patientId: patient._id,
            dealId: deal?._id || null,
            status: 'active',
            enrolledAt,
            steps: buildSteps(sequence, enrolledAt),
          },
        },
        { upsert: true, new: false, rawResult: true }
      );

      // rawResult's `lastErrorObject.upserted` is only set when this call
      // actually inserted a new document (vs. matching an existing one) -
      // that's how we tell a fresh enrollment from a no-op re-trigger.
      if (enrollment.lastErrorObject?.upserted) {
        await MarketingSequence.updateOne({ _id: sequence._id }, { $inc: { 'stats.totalEnrolled': 1 } });
      }
    } catch (err) {
      // A duplicate-key race (two triggers firing near-simultaneously) is
      // expected and harmless given the unique index; anything else is worth
      // logging but should never block the caller's own request.
      if (err?.code !== 11000) {
        console.error(`[sequences] enrollment failed for sequence ${sequence._id}:`, err.message);
      }
    }
  }
}

async function sendStep({ enrollment, sequence, stepDef, patient, workspace }) {
  const trackingId = randomUUID();
  const context = buildMergeContext({ patient, workspace });
  const subject = renderMergeTags(stepDef.subject, context);
  const bodyHtml = renderMergeTags(stepDef.bodyHtml, context);
  const html = `${bodyHtml}${buildTrackingPixelTag(trackingId)}`;

  const log = await EmailLog.create({
    workspaceId: enrollment.workspaceId,
    patientId: patient._id,
    sequenceId: sequence._id,
    sequenceStepNumber: stepDef.stepNumber,
    recipientEmail: patient.email,
    subject,
    trackingId,
    sentAt: new Date(),
  });

  try {
    await sendCampaignEmail({ to: patient.email, subject, html, text: stripHtml(bodyHtml), workspace });
    return { ok: true, log };
  } catch (err) {
    console.error(`[sequences] send failed for ${patient.email}:`, err.message);
    log.bounced = true;
    await log.save();
    return { ok: false, log };
  }
}

/**
 * Processes one due enrollment: sends its earliest due pending step (or
 * marks it skipped if the step was since removed from the sequence), then
 * updates the enrollment/sequence stats accordingly.
 *
 * Re-reads the enrollment fresh before acting, and only proceeds while it's
 * still 'active' - a pixel open that lands between the tick's initial query
 * and this call (handleStepOpened, below) must win the race and stop the
 * send, never the other way around.
 */
async function processEnrollment(enrollmentId, patientsById, sequencesById, workspacesById) {
  const enrollment = await SequenceEnrollment.findById(enrollmentId);
  if (!enrollment || enrollment.status !== 'active') return;

  const now = Date.now();
  const dueStep = enrollment.steps
    .filter((s) => s.status === 'pending')
    .sort((a, b) => a.stepNumber - b.stepNumber)
    .find((s) => new Date(s.scheduledAt).getTime() <= now);
  if (!dueStep) return;

  const sequence = sequencesById.get(enrollment.sequenceId.toString());
  const stepDef = sequence?.steps.find((s) => s.stepNumber === dueStep.stepNumber);
  const patient = patientsById.get(enrollment.patientId.toString());
  const workspace = workspacesById.get(enrollment.workspaceId.toString());

  // The sequence itself was deactivated, deleted, or the step was removed
  // since this patient enrolled, or the patient has no email on file -
  // nothing sane to send. Skip just this step rather than failing the
  // whole enrollment.
  if (!sequence || !stepDef || !patient?.email) {
    await SequenceEnrollment.updateOne(
      { _id: enrollment._id, 'steps.stepNumber': dueStep.stepNumber },
      { $set: { 'steps.$.status': 'skipped' } }
    );
    return;
  }

  const result = await sendStep({ enrollment, sequence, stepDef, patient, workspace });

  if (result.ok) {
    await SequenceEnrollment.updateOne(
      { _id: enrollment._id, 'steps.stepNumber': dueStep.stepNumber },
      {
        $set: {
          'steps.$.status': 'sent',
          'steps.$.sentAt': new Date(),
          'steps.$.emailLogId': result.log._id,
        },
      }
    );
    await MarketingSequence.updateOne({ _id: sequence._id }, { $inc: { 'stats.sent': 1 } });

    const remaining = enrollment.steps.filter(
      (s) => s.stepNumber !== dueStep.stepNumber && s.status === 'pending'
    );
    if (remaining.length === 0) {
      const completedUpdate = await SequenceEnrollment.findOneAndUpdate(
        { _id: enrollment._id, status: 'active' },
        { $set: { status: 'completed' } }
      );
      if (completedUpdate) {
        await MarketingSequence.updateOne({ _id: sequence._id }, { $inc: { 'stats.completed': 1 } });
      }
    }
  } else {
    // A hard send failure ends the drip for this patient - no point mailing
    // a dead address again on the next tick.
    await SequenceEnrollment.updateOne(
      { _id: enrollment._id, 'steps.stepNumber': dueStep.stepNumber },
      { $set: { 'steps.$.status': 'failed', status: 'stopped_bounced' } }
    );
    await MarketingSequence.updateOne({ _id: sequence._id }, { $inc: { 'stats.bounced': 1 } });
  }
}

/**
 * Cron entry point (see jobs/sequenceCron.js). Finds every enrollment with a
 * step due to send and processes them one at a time - this app has no queue
 * infrastructure, and sequence volume is low enough that a plain sequential
 * loop is enough (mirrors campaignService's in-process batch approach).
 */
export async function runSequenceTick() {
  const now = new Date();
  const dueEnrollments = await SequenceEnrollment.find({
    status: 'active',
    steps: { $elemMatch: { status: 'pending', scheduledAt: { $lte: now } } },
  }).select('_id patientId sequenceId workspaceId');

  if (!dueEnrollments.length) return { processed: 0 };

  const sequenceIds = [...new Set(dueEnrollments.map((e) => e.sequenceId.toString()))];
  const patientIds = [...new Set(dueEnrollments.map((e) => e.patientId.toString()))];
  const workspaceIds = [...new Set(dueEnrollments.map((e) => e.workspaceId.toString()))];

  const [sequences, patients, workspaces] = await Promise.all([
    MarketingSequence.find({ _id: { $in: sequenceIds } }),
    Patient.find({ _id: { $in: patientIds } }),
    Workspace.find({ _id: { $in: workspaceIds } }),
  ]);

  const sequencesById = new Map(sequences.map((s) => [s._id.toString(), s]));
  const patientsById = new Map(patients.map((p) => [p._id.toString(), p]));
  const workspacesById = new Map(workspaces.map((w) => [w._id.toString(), w]));

  for (const enrollment of dueEnrollments) {
    try {
      await processEnrollment(enrollment._id, patientsById, sequencesById, workspacesById);
    } catch (err) {
      console.error(`[sequences] tick failed for enrollment ${enrollment._id}:`, err.message);
    }
  }

  return { processed: dueEnrollments.length };
}

/**
 * Real-time "open = stop": called by trackingController right after it
 * records an open on an EmailLog that belongs to a sequence step. Guarded so
 * only the first open per enrollment wins (mirrors the atomic
 * findOneAndUpdate({status:'active'}) race-winner pattern used everywhere
 * else in this file), so a slow-arriving duplicate pixel hit never
 * double-counts stats.opened.
 */
export async function handleStepOpened(emailLog) {
  if (!emailLog?.sequenceId) return;

  const enrollment = await SequenceEnrollment.findOneAndUpdate(
    {
      sequenceId: emailLog.sequenceId,
      patientId: emailLog.patientId,
      status: 'active',
      steps: { $elemMatch: { emailLogId: emailLog._id } },
    },
    { $set: { status: 'stopped_opened' } }
  );

  if (enrollment) {
    await MarketingSequence.updateOne({ _id: emailLog.sequenceId }, { $inc: { 'stats.opened': 1 } });
  }
}

export default { enrollForTrigger, runSequenceTick, handleStepOpened };
