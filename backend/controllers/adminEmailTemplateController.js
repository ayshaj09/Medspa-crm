import { EmailTemplate, DEFAULT_EMAIL_TEMPLATE } from '../models/index.js';
import { DEFAULT_DESIGN, sanitizeDesign } from '../services/emailDesignService.js';

const EDITABLE_FIELDS = ['logoText', 'bodyTemplate', 'ctaText', 'ctaColor', 'ctaUrl'];
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function toPublicTemplate(doc, workspace) {
  return {
    logoText: doc?.logoText || workspace?.name || '',
    bodyTemplate: doc?.bodyTemplate || DEFAULT_EMAIL_TEMPLATE.bodyTemplate,
    ctaText: doc?.ctaText || DEFAULT_EMAIL_TEMPLATE.ctaText,
    ctaColor: doc?.ctaColor || DEFAULT_EMAIL_TEMPLATE.ctaColor,
    ctaUrl: doc?.ctaUrl || '',
    design: { ...DEFAULT_DESIGN, ...(doc?.design ? doc.design.toObject?.() ?? doc.design : {}) },
    updatedAt: doc?.updatedAt || null,
  };
}

/**
 * GET /api/admin/email-template
 * Returns the workspace's saved template, or sensible defaults if none has
 * been saved yet (so the editor always has something valid to preview/edit).
 */
export async function getEmailTemplate(req, res, next) {
  try {
    const doc = await EmailTemplate.findOne({ workspaceId: req.workspaceId }).lean();
    return res.json({ template: toPublicTemplate(doc, req.workspace) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/admin/email-template
 * Upserts the workspace's template. This is what the actual outbound patient
 * emails (backend/services/emailService.js) read at send time.
 */
export async function updateEmailTemplate(req, res, next) {
  try {
    const updates = {};
    for (const field of EDITABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field].toString().trim();
      }
    }

    if (updates.ctaColor && !HEX_COLOR_PATTERN.test(updates.ctaColor)) {
      return res.status(400).json({ error: 'ctaColor must be a hex color like #B76E79' });
    }
    if (updates.bodyTemplate !== undefined && updates.bodyTemplate.length > 4000) {
      return res.status(400).json({ error: 'bodyTemplate is too long' });
    }

    if (req.body.design !== undefined) {
      updates.design = sanitizeDesign(req.body.design);
    }

    const doc = await EmailTemplate.findOneAndUpdate(
      { workspaceId: req.workspaceId },
      { $set: { ...updates, updatedBy: req.user.id } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );

    return res.json({ template: toPublicTemplate(doc, req.workspace) });
  } catch (err) {
    return next(err);
  }
}

export default { getEmailTemplate, updateEmailTemplate };
