import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

/**
 * Verifies the Bearer JWT on admin requests and loads the current user.
 * On success attaches req.user = { id, workspaceId, role, email, name },
 * matching the shape middleware/tenant.js's resolveTenant expects.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const user = await User.findById(payload.sub);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    req.user = {
      id: user._id.toString(),
      workspaceId: user.workspaceId.toString(),
      role: user.role,
      email: user.email,
      name: user.name,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

export default { requireAuth };
