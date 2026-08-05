import mongoose from 'mongoose';
import { Deal, User } from '../models/index.js';
import { sendPatientConfirmationEmail } from '../services/emailService.js';

function toLead(deal) {
  const patient = deal.patientId;
  const assignedTo = deal.assignedTo;
  return {
    id: deal._id.toString(),
    name: patient ? `${patient.firstName} ${patient.lastName}`.trim() : deal.dealName,
    email: patient?.email || '',
    phone: patient?.phone || '',
    status: deal.stage,
    source: deal.source,
    createdAt: deal.createdAt,
    scheduledAt: deal.scheduledAt || null,
    assignedTo: assignedTo ? { id: assignedTo._id.toString(), name: assignedTo.name } : null,
    interestedServices: deal.interestedServices || [],
    notes: deal.notes || '',
    intake: patient?.medicalHistoryNotes
      ? {
          interestedServices: (deal.interestedServices || []).map((s) => s.serviceName).join(', ') || 'N/A',
          medicalNotes: patient.medicalHistoryNotes,
        }
      : null,
    chatLog: [],
  };
}

/**
 * GET /api/admin/leads
 * Requires requireAuth + resolveTenant. Returns every Deal for the
 * authenticated user's workspace, newest first, shaped for the Leads
 * Pipeline UI (name/email/phone come from the linked Patient).
 */
export async function listLeads(req, res, next) {
  try {
    const deals = await Deal.find({ workspaceId: req.workspaceId })
      .populate('patientId', 'firstName lastName email phone medicalHistoryNotes')
      .populate('assignedTo', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ leads: deals.map(toLead) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/leads/:id
 * Body: { assignedTo?: string | null, scheduledAt?: string | null }
 * Assigns a practitioner and/or a consultation time to a lead. When
 * scheduledAt is newly set, re-sends the patient confirmation email so it
 * reflects the now-known appointment time (see emailService.sendPatientConfirmationEmail).
 */
export async function updateLead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid lead id' });
    }

    const deal = await Deal.findOne({ _id: id, workspaceId: req.workspaceId }).populate(
      'patientId',
      'firstName lastName email phone medicalHistoryNotes'
    );

    if (!deal) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    let scheduleChanged = false;

    if ('assignedTo' in req.body) {
      const assignedTo = req.body.assignedTo;
      if (assignedTo === null || assignedTo === '') {
        deal.assignedTo = null;
      } else {
        if (!mongoose.isValidObjectId(assignedTo)) {
          return res.status(400).json({ error: 'Invalid assignedTo id' });
        }
        const practitioner = await User.findOne({
          _id: assignedTo,
          workspaceId: req.workspaceId,
          role: 'practitioner',
          isActive: true,
        });
        if (!practitioner) {
          return res.status(400).json({ error: 'Practitioner not found in this workspace' });
        }
        deal.assignedTo = practitioner._id;
      }
    }

    if ('scheduledAt' in req.body) {
      const scheduledAt = req.body.scheduledAt;
      if (scheduledAt === null || scheduledAt === '') {
        deal.scheduledAt = null;
      } else {
        const parsed = new Date(scheduledAt);
        if (Number.isNaN(parsed.getTime())) {
          return res.status(400).json({ error: 'Invalid scheduledAt date' });
        }
        deal.scheduledAt = parsed;
        scheduleChanged = true;
      }
    }

    await deal.save();
    await deal.populate('assignedTo', 'name');

    if (scheduleChanged) {
      sendPatientConfirmationEmail({ workspace: req.workspace, patient: deal.patientId, deal }).catch((err) => {
        console.error('[admin/leads] failed to send schedule confirmation email:', err.message);
      });
    }

    return res.json({ lead: toLead(deal.toObject()) });
  } catch (err) {
    return next(err);
  }
}

export default { listLeads, updateLead };
