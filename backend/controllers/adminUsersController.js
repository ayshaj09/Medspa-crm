import bcrypt from 'bcryptjs';
import { User, USER_ROLES } from '../models/index.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    branch: user.branch || '',
    isActive: user.isActive,
  };
}

/**
 * GET /api/admin/users
 */
export async function listUsers(req, res, next) {
  try {
    const users = await User.find({ workspaceId: req.workspaceId }).sort({ name: 1 }).lean();
    return res.json({ users: users.map(toPublicUser) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/users
 * Body: { name, email, password, role, branch }
 * Requires requireRole('owner', 'admin') upstream - creating internal staff
 * accounts is a privileged action.
 */
export async function createUser(req, res, next) {
  try {
    const name = (req.body?.name || '').toString().trim();
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const password = (req.body?.password || '').toString();
    const role = (req.body?.role || '').toString();
    const branch = (req.body?.branch || '').toString().trim();

    const errors = [];
    if (!name) errors.push('name is required');
    if (!email || !EMAIL_PATTERN.test(email)) errors.push('a valid email is required');
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      errors.push(`password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    if (!USER_ROLES.includes(role)) {
      errors.push(`role must be one of: ${USER_ROLES.join(', ')}`);
    }
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid user submission', details: errors });
    }

    const existing = await User.findOne({ workspaceId: req.workspaceId, email });
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists in your workspace.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      workspaceId: req.workspaceId,
      name,
      email,
      passwordHash,
      role,
      branch,
    });

    return res.status(201).json({ user: toPublicUser(user) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/users/:id/active
 * Body: { isActive: boolean }
 * Requires requireRole('owner', 'admin') upstream. Refuses to let a user
 * deactivate their own account, to avoid an accidental self-lockout.
 */
export async function setUserActive(req, res, next) {
  try {
    const { id } = req.params;
    const isActive = Boolean(req.body?.isActive);

    if (id === req.user.id && !isActive) {
      return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    }

    const user = await User.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: { isActive } },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user: toPublicUser(user) });
  } catch (err) {
    return next(err);
  }
}

export default { listUsers, createUser, setUserActive };
