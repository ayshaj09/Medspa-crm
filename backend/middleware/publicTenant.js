import { Workspace } from '../models/index.js';

const SUBDOMAIN_PATTERN = /^[a-z0-9-]+$/;

/**
 * Resolves the target Workspace for an unauthenticated public request using
 * a client-supplied `workspaceSubdomain` (body, then query, then params).
 * This is intentionally separate from middleware/tenant.js's resolveTenant,
 * which trusts req.user from an authenticated session - public routes have
 * no session, so the subdomain itself is the only tenant signal, and it is
 * validated against a strict charset before hitting the database.
 *
 * On success, attaches:
 *   req.workspaceId -> string form of the workspace ObjectId
 *   req.workspace    -> the loaded Workspace document
 */
export async function resolvePublicWorkspace(req, res, next) {
  try {
    const subdomain = (
      req.body?.workspaceSubdomain ||
      req.query?.workspaceSubdomain ||
      req.params?.workspaceSubdomain ||
      ''
    )
      .toString()
      .trim()
      .toLowerCase();

    if (!subdomain) {
      return res.status(400).json({ error: 'workspaceSubdomain is required' });
    }

    if (!SUBDOMAIN_PATTERN.test(subdomain)) {
      return res.status(400).json({ error: 'Invalid workspaceSubdomain format' });
    }

    const workspace = await Workspace.findOne({ subdomain });

    if (!workspace) {
      return res.status(404).json({ error: 'We could not find that clinic. Please check your booking link.' });
    }

    if (!workspace.isActive) {
      return res.status(403).json({ error: 'This clinic is not currently accepting bookings.' });
    }

    req.workspaceId = workspace._id.toString();
    req.workspace = workspace;

    return next();
  } catch (err) {
    return next(err);
  }
}

export default { resolvePublicWorkspace };
