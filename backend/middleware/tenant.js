import mongoose from 'mongoose';
import { Workspace } from '../models/index.js';

const { isValidObjectId } = mongoose;

/**
 * Requires that req.user was already populated by an auth middleware
 * (e.g. verifying a JWT) and that it carries a workspaceId. This is the
 * single source of truth for tenant scope - never trust a workspaceId
 * supplied by the client (headers, body, query, params) on its own.
 *
 * On success, attaches:
 *   req.workspaceId   -> string form of the workspace ObjectId
 *   req.workspace     -> the loaded Workspace document
 */
export async function resolveTenant(req, res, next) {
  try {
    if (!req.user || !req.user.workspaceId) {
      return res.status(401).json({ error: 'Unauthenticated: no workspace context on user' });
    }

    const workspaceId = req.user.workspaceId.toString();

    if (!isValidObjectId(workspaceId)) {
      return res.status(400).json({ error: 'Invalid workspace identifier' });
    }

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    if (!workspace.isActive) {
      return res.status(403).json({ error: 'Workspace is inactive' });
    }

    req.workspaceId = workspaceId;
    req.workspace = workspace;

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Defense-in-depth check: if a request also carries an explicit workspaceId
 * in params, body, or query (e.g. a REST route like /workspaces/:workspaceId/...),
 * ensure it matches the authenticated user's tenant. Blocks cross-tenant
 * access attempts where a user tries to reference another workspace's id.
 *
 * Must run after resolveTenant.
 */
export function enforceTenantMatch(req, res, next) {
  if (!req.workspaceId) {
    return res.status(500).json({ error: 'Tenant context missing - resolveTenant must run first' });
  }

  const candidates = [
    req.params?.workspaceId,
    req.body?.workspaceId,
    req.query?.workspaceId,
  ].filter(Boolean);

  const mismatch = candidates.some((candidate) => candidate.toString() !== req.workspaceId);

  if (mismatch) {
    return res.status(403).json({ error: 'Cross-tenant access denied' });
  }

  return next();
}

/**
 * Verifies the authenticated user's role is one of the allowed roles.
 * Usage: router.post('/patients', resolveTenant, requireRole('owner', 'admin'), handler)
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient role permissions' });
    }

    return next();
  };
}

/**
 * Convenience helper for building tenant-scoped Mongoose queries/documents.
 * Always spreads workspaceId last so a spoofed value in `extra` cannot
 * override the authenticated tenant scope.
 *
 * Example: Patient.find(scopedFilter(req, { isActive: true }))
 */
export function scopedFilter(req, extra = {}) {
  if (!req.workspaceId) {
    throw new Error('scopedFilter called without resolved tenant context');
  }
  return { ...extra, workspaceId: req.workspaceId };
}

export default {
  resolveTenant,
  enforceTenantMatch,
  requireRole,
  scopedFilter,
};
