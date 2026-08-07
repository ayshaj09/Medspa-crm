import mongoose from 'mongoose';
import { MarketingSequence, SequenceEnrollment, MARKETING_TRIGGER_EVENTS } from '../models/index.js';

function withDerivedStats(stats = {}) {
  const s = { totalEnrolled: 0, sent: 0, completed: 0, opened: 0, bounced: 0, ...stats };
  // 'active' isn't stored - it's whatever's left once the other buckets are
  // subtracted out, same trick Campaign-adjacent stats use elsewhere.
  s.active = Math.max(0, s.totalEnrolled - s.completed - s.opened - s.bounced);
  return s;
}

function toPublicSequence(s) {
  return {
    id: s._id.toString(),
    title: s.title,
    description: s.description || '',
    triggerEvent: s.triggerEvent,
    steps: (s.steps || [])
      .slice()
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((step) => ({
        stepNumber: step.stepNumber,
        delayHours: step.delayHours,
        subject: step.subject,
        bodyHtml: step.bodyHtml,
      })),
    isActive: s.isActive,
    stats: withDerivedStats(s.stats),
    createdAt: s.createdAt,
  };
}

function toPublicEnrollment(e) {
  const patient = e.patientId;
  return {
    id: e._id.toString(),
    patientName: patient?.firstName ? `${patient.firstName} ${patient.lastName}`.trim() : 'Unknown patient',
    patientEmail: patient?.email || '',
    status: e.status,
    enrolledAt: e.enrolledAt,
    steps: (e.steps || []).map((step) => ({
      stepNumber: step.stepNumber,
      scheduledAt: step.scheduledAt,
      status: step.status,
      sentAt: step.sentAt,
    })),
  };
}

function validateSteps(rawSteps) {
  const errors = [];
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    return { errors: ['at least one step is required'], steps: [] };
  }

  const steps = rawSteps.map((raw, index) => {
    const delayHours = Number(raw?.delayHours);
    const subject = (raw?.subject || '').toString().trim();
    const bodyHtml = (raw?.bodyHtml || '').toString();

    if (!Number.isFinite(delayHours) || delayHours < 0) {
      errors.push(`step ${index + 1}: delayHours must be a non-negative number`);
    }
    if (!subject) errors.push(`step ${index + 1}: subject is required`);
    if (!bodyHtml.trim()) errors.push(`step ${index + 1}: bodyHtml is required`);

    return { stepNumber: index + 1, delayHours, subject, bodyHtml };
  });

  return { errors, steps };
}

function validateFields(body, { partial } = {}) {
  const errors = [];
  const update = {};

  if (!partial || 'title' in body) {
    const title = (body.title || '').toString().trim();
    if (!title) errors.push('title is required');
    else update.title = title;
  }
  if ('description' in body) {
    update.description = (body.description || '').toString().slice(0, 1000);
  }
  if (!partial || 'triggerEvent' in body) {
    if (!MARKETING_TRIGGER_EVENTS.includes(body.triggerEvent)) {
      errors.push(`triggerEvent must be one of: ${MARKETING_TRIGGER_EVENTS.join(', ')}`);
    } else {
      update.triggerEvent = body.triggerEvent;
    }
  }
  if (!partial || 'steps' in body) {
    const { errors: stepErrors, steps } = validateSteps(body.steps);
    errors.push(...stepErrors);
    if (stepErrors.length === 0) update.steps = steps;
  }

  return { errors, update };
}

/**
 * GET /api/admin/marketing-sequences
 */
export async function listSequences(req, res, next) {
  try {
    const sequences = await MarketingSequence.find({ workspaceId: req.workspaceId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ sequences: sequences.map(toPublicSequence) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/marketing-sequences
 * Body: { title, description?, triggerEvent, steps: [{ delayHours, subject, bodyHtml }] }
 */
export async function createSequence(req, res, next) {
  try {
    const { errors, update } = validateFields(req.body || {});
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid sequence submission', details: errors });
    }

    const sequence = await MarketingSequence.create({
      ...update,
      workspaceId: req.workspaceId,
      createdBy: req.user.id,
    });

    return res.status(201).json({ sequence: toPublicSequence(sequence) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/marketing-sequences/:id
 * Editing steps only changes what a not-yet-sent step will contain -
 * enrollments already track progress by stepNumber, so removing a step a
 * patient is mid-way through just gets skipped on their next tick (see
 * sequenceService.processEnrollment).
 */
export async function updateSequence(req, res, next) {
  try {
    const { id } = req.params;
    const { errors, update } = validateFields(req.body || {}, { partial: true });
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid sequence submission', details: errors });
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const sequence = await MarketingSequence.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: update },
      { new: true }
    );

    if (!sequence) {
      return res.status(404).json({ error: 'Sequence not found' });
    }

    return res.json({ sequence: toPublicSequence(sequence) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/marketing-sequences/:id/active
 * Body: { isActive }
 */
export async function setSequenceActive(req, res, next) {
  try {
    const { id } = req.params;
    const isActive = Boolean(req.body?.isActive);

    const sequence = await MarketingSequence.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: { isActive } },
      { new: true }
    );

    if (!sequence) {
      return res.status(404).json({ error: 'Sequence not found' });
    }

    return res.json({ sequence: toPublicSequence(sequence) });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/admin/marketing-sequences/:id/enrollments
 */
export async function listSequenceEnrollments(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid sequence id' });
    }

    const sequence = await MarketingSequence.findOne({ _id: id, workspaceId: req.workspaceId }).select('_id');
    if (!sequence) {
      return res.status(404).json({ error: 'Sequence not found' });
    }

    const enrollments = await SequenceEnrollment.find({ sequenceId: id, workspaceId: req.workspaceId })
      .populate('patientId', 'firstName lastName email')
      .sort({ enrolledAt: -1 })
      .limit(500)
      .lean();

    return res.json({ enrollments: enrollments.map(toPublicEnrollment) });
  } catch (err) {
    return next(err);
  }
}

export default {
  listSequences,
  createSequence,
  updateSequence,
  setSequenceActive,
  listSequenceEnrollments,
};
