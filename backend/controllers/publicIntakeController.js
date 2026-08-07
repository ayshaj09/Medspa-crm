import mongoose from 'mongoose';
import { Patient, Deal, Service } from '../models/index.js';
import { notifyNewIntake } from '../services/emailService.js';
import { enrollForTrigger } from '../services/sequenceService.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]{7,20}$/;
const MAX_NOTES_LENGTH = 5000;
const MAX_SERVICES = 20;

function validateIntakePayload(body) {
  const errors = [];
  const firstName = (body.firstName || '').toString().trim();
  const lastName = (body.lastName || '').toString().trim();
  const email = (body.email || '').toString().trim().toLowerCase();
  const phone = (body.phone || '').toString().trim();
  const medicalNotes = (body.medicalNotes || '').toString().trim();
  const selectedServices = Array.isArray(body.selectedServices) ? body.selectedServices : [];

  if (!firstName) errors.push('firstName is required');
  if (firstName.length > 100) errors.push('firstName is too long');

  if (!lastName) errors.push('lastName is required');
  if (lastName.length > 100) errors.push('lastName is too long');

  if (!email && !phone) {
    errors.push('either email or phone is required');
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    errors.push('email is not a valid email address');
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.push('phone is not a valid phone number');
  }
  if (medicalNotes.length > MAX_NOTES_LENGTH) {
    errors.push(`medicalNotes cannot exceed ${MAX_NOTES_LENGTH} characters`);
  }
  if (selectedServices.length > MAX_SERVICES) {
    errors.push(`selectedServices cannot exceed ${MAX_SERVICES} entries`);
  }
  if (selectedServices.some((s) => typeof s !== 'string' || !s.trim())) {
    errors.push('selectedServices must be an array of non-empty strings');
  }

  return {
    errors,
    data: { firstName, lastName, email, phone, medicalNotes, selectedServices },
  };
}

async function resolveInterestedServices(workspaceId, selectedServices) {
  if (!selectedServices.length) return [];

  const objectIdCandidates = selectedServices.filter((s) => mongoose.isValidObjectId(s));
  const matchedServices = objectIdCandidates.length
    ? await Service.find({
        workspaceId,
        _id: { $in: objectIdCandidates },
      }).lean()
    : [];

  const matchedIds = new Set(matchedServices.map((s) => s._id.toString()));

  const resolved = matchedServices.map((s) => ({
    serviceId: s._id,
    serviceName: s.serviceName,
  }));

  // Any entry that wasn't a matching Service _id is treated as a free-text
  // service name (e.g. the client sent labels instead of ids) so the lead's
  // stated interest is never silently dropped.
  for (const raw of selectedServices) {
    if (!matchedIds.has(raw)) {
      resolved.push({ serviceId: null, serviceName: raw.trim() });
    }
  }

  return resolved;
}

/**
 * POST /api/public/intake
 * Body: { workspaceSubdomain, firstName, lastName, email, phone, selectedServices, medicalNotes }
 * req.workspace / req.workspaceId are attached by resolvePublicWorkspace middleware.
 */
export async function submitIntake(req, res, next) {
  try {
    const { errors, data } = validateIntakePayload(req.body);
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid intake submission', details: errors });
    }

    const { firstName, lastName, email, phone, medicalNotes, selectedServices } = data;
    const workspaceId = req.workspaceId;

    const matchConditions = [];
    if (email) matchConditions.push({ email });
    if (phone) matchConditions.push({ phone });

    const setFields = { firstName, lastName };
    if (email) setFields.email = email;
    if (phone) setFields.phone = phone;
    if (medicalNotes) setFields.medicalHistoryNotes = medicalNotes;

    const patient = await Patient.findOneAndUpdate(
      { workspaceId, $or: matchConditions },
      {
        $set: setFields,
        $setOnInsert: { workspaceId },
        $addToSet: { tags: 'web-lead' },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );

    const interestedServices = await resolveInterestedServices(workspaceId, selectedServices);
    const estimatedValue = 0;

    const deal = await Deal.create({
      workspaceId,
      patientId: patient._id,
      dealName: `${firstName} ${lastName} - Website Inquiry`,
      stage: 'new_lead',
      source: 'public_booking_widget',
      interestedServices,
      estimatedValue,
      notes: medicalNotes ? `Medical notes submitted with intake form:\n${medicalNotes}` : '',
    });

    notifyNewIntake({ workspace: req.workspace, patient, deal }).catch((err) => {
      console.error('[public/intake] notifyNewIntake failed:', err.message);
    });

    enrollForTrigger(workspaceId, 'form_submitted', { patient, deal }).catch((err) => {
      console.error('[public/intake] sequence enrollment failed:', err.message);
    });

    return res.status(201).json({
      message: 'Thanks! Your information has been received.',
      patient: {
        id: patient._id,
        firstName: patient.firstName,
        lastName: patient.lastName,
        email: patient.email,
        phone: patient.phone,
      },
      deal: {
        id: deal._id,
        stage: deal.stage,
        interestedServices: deal.interestedServices,
      },
    });
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ error: 'Invalid intake submission', details: Object.keys(err.errors) });
    }
    return next(err);
  }
}

export default { submitIntake };
