import mongoose from 'mongoose';
import { Deal, Patient, Service, User, VISIT_STATUS_VALUES } from '../models/index.js';
import { toLead } from './adminLeadsController.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]{7,20}$/;

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

/**
 * GET /api/admin/front-desk/schedule
 * Today's leads with a scheduled visit. Deal.scheduledAt is the CRM's real
 * scheduling record (see LeadsPage/PractitionerDashboard) - the separate
 * Appointment collection exists in the schema but nothing currently writes
 * to it, so it would show an empty board.
 */
export async function listTodaysSchedule(req, res, next) {
  try {
    const deals = await Deal.find({
      workspaceId: req.workspaceId,
      isArchived: false,
      scheduledAt: { $gte: startOfToday(), $lte: endOfToday() },
    })
      .populate('patientId', 'firstName lastName email phone medicalHistoryNotes')
      .populate('assignedTo', 'name')
      .sort({ scheduledAt: 1 })
      .lean();

    return res.json({ schedule: deals.map(toLead) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/front-desk/schedule/:id/visit-status
 * Body: { visitStatus }
 * The day-of-visit workflow (checked-in / in-treatment / completed /
 * no-show) - distinct from the practitioner's "Mark Procedure Complete"
 * action, which additionally records which services were performed for
 * billing. This just tracks where the patient is in today's visit.
 */
export async function updateVisitStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid lead id' });
    }

    const { visitStatus } = req.body || {};
    if (!VISIT_STATUS_VALUES.includes(visitStatus)) {
      return res.status(400).json({ error: `visitStatus must be one of: ${VISIT_STATUS_VALUES.join(', ')}` });
    }

    const deal = await Deal.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: { visitStatus } },
      { new: true }
    )
      .populate('patientId', 'firstName lastName email phone medicalHistoryNotes')
      .populate('assignedTo', 'name');

    if (!deal) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    return res.json({ lead: toLead(deal) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/front-desk/walk-in
 * Body: { firstName, lastName, email?, phone?, dob?, requestedService?, assignedTo? }
 * Finds-or-creates the Patient (same dedupe-by-email/phone pattern as the
 * public intake form), then creates a Deal with source:'walk_in',
 * stage:'new_lead', visitStatus:'checked_in' (they're here right now).
 * assignedTo left null means "unassigned, for admin review" per the spec.
 */
export async function registerWalkIn(req, res, next) {
  try {
    const firstName = (req.body?.firstName || '').toString().trim();
    const lastName = (req.body?.lastName || '').toString().trim();
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const phone = (req.body?.phone || '').toString().trim();
    const dob = req.body?.dob;
    const requestedService = (req.body?.requestedService || '').toString().trim();
    const assignedTo = req.body?.assignedTo;

    const errors = [];
    if (!firstName) errors.push('firstName is required');
    if (!lastName) errors.push('lastName is required');
    if (!email && !phone) errors.push('either email or phone is required');
    if (email && !EMAIL_PATTERN.test(email)) errors.push('email is not a valid email address');
    if (phone && !PHONE_PATTERN.test(phone)) errors.push('phone is not a valid phone number');

    let practitioner = null;
    if (assignedTo) {
      if (!mongoose.isValidObjectId(assignedTo)) {
        errors.push('assignedTo is invalid');
      } else {
        practitioner = await User.findOne({
          _id: assignedTo,
          workspaceId: req.workspaceId,
          role: 'practitioner',
          isActive: true,
        });
        if (!practitioner) errors.push('assignedTo must be an active practitioner in this workspace');
      }
    }

    if (errors.length) {
      return res.status(400).json({ error: 'Invalid walk-in submission', details: errors });
    }

    const matchConditions = [];
    if (email) matchConditions.push({ email });
    if (phone) matchConditions.push({ phone });

    const setFields = { firstName, lastName };
    if (email) setFields.email = email;
    if (phone) setFields.phone = phone;
    if (dob) {
      const parsedDob = new Date(dob);
      if (!Number.isNaN(parsedDob.getTime())) setFields.dob = parsedDob;
    }

    const patient = await Patient.findOneAndUpdate(
      { workspaceId: req.workspaceId, $or: matchConditions },
      {
        $set: setFields,
        $setOnInsert: { workspaceId: req.workspaceId },
        $addToSet: { tags: 'walk-in' },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );

    let interestedServices = [];
    if (requestedService) {
      if (mongoose.isValidObjectId(requestedService)) {
        const service = await Service.findOne({ _id: requestedService, workspaceId: req.workspaceId });
        interestedServices = service
          ? [{ serviceId: service._id, serviceName: service.serviceName }]
          : [{ serviceId: null, serviceName: requestedService }];
      } else {
        interestedServices = [{ serviceId: null, serviceName: requestedService }];
      }
    }

    const deal = await Deal.create({
      workspaceId: req.workspaceId,
      patientId: patient._id,
      dealName: `${firstName} ${lastName} - Walk-In`,
      stage: 'new_lead',
      source: 'walk_in',
      interestedServices,
      assignedTo: practitioner?._id || null,
      scheduledAt: new Date(),
      visitStatus: 'checked_in',
    });

    const populated = await deal.populate([
      { path: 'patientId', select: 'firstName lastName email phone medicalHistoryNotes' },
      { path: 'assignedTo', select: 'name' },
    ]);

    return res.status(201).json({ lead: toLead(populated) });
  } catch (err) {
    return next(err);
  }
}

export default { listTodaysSchedule, updateVisitStatus, registerWalkIn };
