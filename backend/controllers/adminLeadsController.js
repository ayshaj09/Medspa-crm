import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { Deal, User, Service, DEAL_STAGE_VALUES } from '../models/index.js';
import { sendPatientConfirmationEmail, notifyProcedureCompleted } from '../services/emailService.js';
import { enrollForTrigger } from '../services/sequenceService.js';
import { UPLOADS_DIR } from '../middleware/upload.js';

export function toLead(deal) {
  const patient = deal.patientId;
  const assignedTo = deal.assignedTo;
  return {
    id: deal._id.toString(),
    patientId: patient?._id?.toString() || null,
    name: patient ? `${patient.firstName} ${patient.lastName}`.trim() : deal.dealName,
    email: patient?.email || '',
    phone: patient?.phone || '',
    status: deal.stage,
    source: deal.source,
    createdAt: deal.createdAt,
    scheduledAt: deal.scheduledAt || null,
    visitStatus: deal.visitStatus || 'scheduled',
    assignedTo: assignedTo ? { id: assignedTo._id.toString(), name: assignedTo.name } : null,
    interestedServices: deal.interestedServices || [],
    performedServices: (deal.performedServices || []).map((s) => ({
      serviceId: s.serviceId ? s.serviceId.toString() : null,
      serviceName: s.serviceName,
    })),
    notes: deal.notes || '',
    intake: patient?.medicalHistoryNotes
      ? {
          interestedServices: (deal.interestedServices || []).map((s) => s.serviceName).join(', ') || 'N/A',
          medicalNotes: patient.medicalHistoryNotes,
        }
      : null,
    chatLog: [],
    beforeAfterImages: (deal.beforeAfterImages || []).map((img) => ({
      id: img._id.toString(),
      url: img.url,
      type: img.type,
      caption: img.caption || '',
      uploadedAt: img.uploadedAt,
    })),
    procedureNotes: deal.procedureNotes || '',
    procedureCompletedAt: deal.procedureCompletedAt || null,
    isArchived: deal.isArchived || false,
    archivedAt: deal.archivedAt || null,
  };
}

function isPractitionerOwnLead(req, deal) {
  return req.user.role !== 'practitioner' || deal.assignedTo?.toString() === req.user.id;
}

/**
 * GET /api/admin/leads
 * Owners/admins/receptionists see every lead in the workspace. Practitioners
 * only see leads assigned to them - this is what backs the practitioner
 * dashboard's "my patients" view, using the exact same endpoint.
 */
export async function listLeads(req, res, next) {
  try {
    const filter = { workspaceId: req.workspaceId };
    if (req.user.role === 'practitioner') {
      filter.assignedTo = req.user.id;
    }

    const deals = await Deal.find(filter)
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
 * Body: { assignedTo?, scheduledAt?, stage?, isArchived? }
 * assignedTo/scheduledAt are front-desk/admin actions (who's seeing the
 * patient and when). stage and isArchived can be updated by admins on any
 * lead, or by a practitioner only on their own assigned lead.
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

    if (!isPractitionerOwnLead(req, deal)) {
      return res.status(403).json({ error: 'You can only update your own assigned leads' });
    }

    const isPractitioner = req.user.role === 'practitioner';
    let scheduleChanged = false;
    const wasUnscheduled = !deal.scheduledAt;

    if ('assignedTo' in req.body) {
      if (isPractitioner) {
        return res.status(403).json({ error: 'Practitioners cannot reassign leads' });
      }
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
      if (isPractitioner) {
        return res.status(403).json({ error: 'Practitioners cannot reschedule leads' });
      }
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

    if ('stage' in req.body) {
      if (!DEAL_STAGE_VALUES.includes(req.body.stage)) {
        return res.status(400).json({ error: `stage must be one of: ${DEAL_STAGE_VALUES.join(', ')}` });
      }
      deal.stage = req.body.stage;
    }

    if ('isArchived' in req.body) {
      const isArchived = Boolean(req.body.isArchived);
      deal.isArchived = isArchived;
      deal.archivedAt = isArchived ? new Date() : null;
    }

    await deal.save();
    await deal.populate('assignedTo', 'name');

    if (scheduleChanged) {
      sendPatientConfirmationEmail({ workspace: req.workspace, patient: deal.patientId, deal }).catch((err) => {
        console.error('[admin/leads] failed to send schedule confirmation email:', err.message);
      });

      if (wasUnscheduled) {
        enrollForTrigger(req.workspaceId, 'appointment_booked', { patient: deal.patientId, deal }).catch((err) => {
          console.error('[admin/leads] sequence enrollment failed:', err.message);
        });
      }
    }

    return res.json({ lead: toLead(deal.toObject()) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/leads/:id/procedure
 * Body: { procedureNotes?, performedServices: [serviceId, ...] }
 * Marks the procedure complete (sets procedureCompletedAt) and notifies the
 * clinic's notification email so front desk/admin knows to create an invoice.
 * performedServices is required - it's what front desk bills off of, so it
 * has to be filled in by the practitioner before the lead can be marked
 * done, not left to whoever creates the invoice later. Practitioners can
 * only do this for their own assigned lead.
 */
export async function markProcedureComplete(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid lead id' });
    }

    const performedServiceIds = Array.isArray(req.body?.performedServices) ? req.body.performedServices : [];
    if (performedServiceIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one procedure that was performed' });
    }
    if (performedServiceIds.some((sid) => !mongoose.isValidObjectId(sid))) {
      return res.status(400).json({ error: 'performedServices must contain valid service ids' });
    }

    const deal = await Deal.findOne({ _id: id, workspaceId: req.workspaceId }).populate(
      'patientId',
      'firstName lastName email phone medicalHistoryNotes'
    );

    if (!deal) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    if (!isPractitionerOwnLead(req, deal)) {
      return res.status(403).json({ error: 'You can only update your own assigned leads' });
    }

    const matchedServices = await Service.find({
      _id: { $in: performedServiceIds },
      workspaceId: req.workspaceId,
    }).select('serviceName');

    if (matchedServices.length !== new Set(performedServiceIds).size) {
      return res.status(400).json({ error: 'One or more selected services were not found in this workspace' });
    }

    deal.performedServices = matchedServices.map((s) => ({ serviceId: s._id, serviceName: s.serviceName }));

    if (req.body?.procedureNotes !== undefined) {
      deal.procedureNotes = req.body.procedureNotes.toString().slice(0, 5000);
    }
    deal.procedureCompletedAt = new Date();

    await deal.save();
    await deal.populate('assignedTo', 'name');

    notifyProcedureCompleted({
      workspace: req.workspace,
      patient: deal.patientId,
      deal,
      practitioner: req.user,
    }).catch((err) => {
      console.error('[admin/leads] failed to send procedure-complete notification:', err.message);
    });

    enrollForTrigger(req.workspaceId, 'post_treatment', { patient: deal.patientId, deal }).catch((err) => {
      console.error('[admin/leads] sequence enrollment failed:', err.message);
    });

    return res.json({ lead: toLead(deal.toObject()) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/leads/:id/images (multipart, field "image")
 * Body fields: type ('before' | 'after'), caption?
 * Requires middleware/upload.js's uploadImage.single('image') to run first.
 */
export async function uploadLeadImage(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid lead id' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'An image file is required' });
    }
    if (!['before', 'after'].includes(req.body?.type)) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'type must be "before" or "after"' });
    }

    const deal = await Deal.findOne({ _id: id, workspaceId: req.workspaceId }).populate(
      'patientId',
      'firstName lastName email phone medicalHistoryNotes'
    );

    if (!deal) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ error: 'Lead not found' });
    }

    if (!isPractitionerOwnLead(req, deal)) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ error: 'You can only update your own assigned leads' });
    }

    deal.beforeAfterImages.push({
      url: `/uploads/${req.file.filename}`,
      type: req.body.type,
      caption: (req.body.caption || '').toString().slice(0, 300),
    });

    await deal.save();
    await deal.populate('assignedTo', 'name');

    return res.status(201).json({ lead: toLead(deal.toObject()) });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return next(err);
  }
}

/**
 * DELETE /api/admin/leads/:id/images/:imageId
 */
export async function deleteLeadImage(req, res, next) {
  try {
    const { id, imageId } = req.params;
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

    if (!isPractitionerOwnLead(req, deal)) {
      return res.status(403).json({ error: 'You can only update your own assigned leads' });
    }

    const image = deal.beforeAfterImages.id(imageId);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const filePath = path.join(UPLOADS_DIR, path.basename(image.url));
    image.deleteOne();
    await deal.save();
    await deal.populate('assignedTo', 'name');

    fs.unlink(filePath, () => {});

    return res.json({ lead: toLead(deal.toObject()) });
  } catch (err) {
    return next(err);
  }
}

export default {
  listLeads,
  updateLead,
  markProcedureComplete,
  uploadLeadImage,
  deleteLeadImage,
};
