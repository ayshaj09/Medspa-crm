import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Workspace } from '../models/index.js';

const TOKEN_TTL = '12h';
const GENERIC_INVALID_MESSAGE = 'Invalid email or password';

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), workspaceId: user.workspaceId.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    workspaceId: user.workspaceId.toString(),
  };
}

export async function login(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const password = (req.body?.password || '').toString();

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user || !user.isActive) {
      return res.status(401).json({ error: GENERIC_INVALID_MESSAGE });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({ error: GENERIC_INVALID_MESSAGE });
    }

    const workspace = await Workspace.findById(user.workspaceId);

    if (!workspace || !workspace.isActive) {
      return res.status(403).json({ error: 'Workspace is inactive' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    return res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    return res.json({ user: toPublicUser(user) });
  } catch (err) {
    return next(err);
  }
}

export default { login, me };
