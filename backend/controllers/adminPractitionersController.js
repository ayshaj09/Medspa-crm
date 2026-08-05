import { User } from '../models/index.js';

/**
 * GET /api/admin/practitioners
 * Lightweight list used to populate the "assign to" dropdown on a lead.
 * Scoped to the authenticated user's workspace.
 */
export async function listPractitioners(req, res, next) {
  try {
    const practitioners = await User.find({
      workspaceId: req.workspaceId,
      role: 'practitioner',
      isActive: true,
    })
      .select('name email')
      .sort({ name: 1 })
      .lean();

    return res.json({
      practitioners: practitioners.map((p) => ({ id: p._id.toString(), name: p.name, email: p.email })),
    });
  } catch (err) {
    return next(err);
  }
}

export default { listPractitioners };
