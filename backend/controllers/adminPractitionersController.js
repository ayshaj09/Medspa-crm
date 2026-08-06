import { User, DUTY_STATUS_VALUES } from '../models/index.js';

function toPublicPractitioner(p) {
  return {
    id: p._id.toString(),
    name: p.name,
    email: p.email,
    branch: p.branch || '',
    dutyStatus: p.dutyStatus || 'available',
    assignedRoom: p.assignedRoom || '',
  };
}

/**
 * GET /api/admin/practitioners
 * Lightweight list used to populate the "assign to" dropdown on a lead, and
 * the front desk's Doctor & Room Matrix (dutyStatus/assignedRoom).
 * Scoped to the authenticated user's workspace.
 */
export async function listPractitioners(req, res, next) {
  try {
    const practitioners = await User.find({
      workspaceId: req.workspaceId,
      role: 'practitioner',
      isActive: true,
    })
      .select('name email branch dutyStatus assignedRoom')
      .sort({ name: 1 })
      .lean();

    return res.json({ practitioners: practitioners.map(toPublicPractitioner) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/practitioners/:id/duty-status
 * Body: { dutyStatus?, assignedRoom? }
 * The front desk's live duty board - any staff member can update it (not
 * owner/admin-restricted like most write actions here), since keeping the
 * room/status board current is exactly the front desk's job.
 */
export async function setDutyStatus(req, res, next) {
  try {
    const { id } = req.params;
    const update = {};

    if ('dutyStatus' in req.body) {
      if (!DUTY_STATUS_VALUES.includes(req.body.dutyStatus)) {
        return res.status(400).json({ error: `dutyStatus must be one of: ${DUTY_STATUS_VALUES.join(', ')}` });
      }
      update.dutyStatus = req.body.dutyStatus;
    }
    if ('assignedRoom' in req.body) {
      update.assignedRoom = (req.body.assignedRoom || '').toString().trim().slice(0, 60);
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const practitioner = await User.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId, role: 'practitioner' },
      { $set: update },
      { new: true }
    ).select('name email branch dutyStatus assignedRoom');

    if (!practitioner) {
      return res.status(404).json({ error: 'Practitioner not found' });
    }

    return res.json({ practitioner: toPublicPractitioner(practitioner) });
  } catch (err) {
    return next(err);
  }
}

export default { listPractitioners, setDutyStatus };
