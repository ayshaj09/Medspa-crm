import { CampaignTemplate, CAMPAIGN_TEMPLATE_CATEGORY_VALUES } from '../models/index.js';
import { DEFAULT_DESIGN, sanitizeDesign, renderDesignHtml } from '../services/emailDesignService.js';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function toPublicTemplate(t) {
  return {
    id: t._id.toString(),
    name: t.name,
    subject: t.subject,
    bodyHtml: t.bodyHtml,
    // null design = this template was saved as raw HTML (Custom HTML mode)
    // rather than built with the designer - the editor uses this to decide
    // which mode to reopen it in.
    design: t.design ? { ...DEFAULT_DESIGN, ...(t.design.toObject?.() ?? t.design) } : null,
    content: t.content || '',
    headerText: t.headerText || '',
    ctaText: t.ctaText || '',
    ctaColor: t.ctaColor || '#B76E79',
    ctaUrl: t.ctaUrl || '',
    category: t.category,
    isActive: t.isActive,
    createdAt: t.createdAt,
  };
}

/**
 * Two ways to submit a template body:
 *  - Design mode: `design` (style) + `content` (body copy) - bodyHtml is
 *    generated server-side via the same renderer emailService.js uses for
 *    the confirmation email, so both surfaces stay visually consistent.
 *  - Custom HTML mode: `bodyHtml` directly (today's original behavior) -
 *    design/content are cleared to null so the editor knows to reopen this
 *    template as raw HTML next time, never silently discarding it.
 */
function validateFields(body, { partial } = {}) {
  const errors = [];
  const update = {};

  if (!partial || 'name' in body) {
    const name = (body.name || '').toString().trim();
    if (!name) errors.push('name is required');
    else update.name = name;
  }
  if (!partial || 'subject' in body) {
    const subject = (body.subject || '').toString().trim();
    if (!subject) errors.push('subject is required');
    else update.subject = subject;
  }
  if ('category' in body) {
    if (!CAMPAIGN_TEMPLATE_CATEGORY_VALUES.includes(body.category)) {
      errors.push(`category must be one of: ${CAMPAIGN_TEMPLATE_CATEGORY_VALUES.join(', ')}`);
    } else {
      update.category = body.category;
    }
  }

  const isDesignMode = 'design' in body || 'content' in body;

  if (isDesignMode) {
    const content = (body.content || '').toString();
    if (!content.replace(/<[^>]+>/g, '').trim()) errors.push('content is required');

    const ctaColor = (body.ctaColor || '#B76E79').toString().trim();
    if (!HEX_COLOR_PATTERN.test(ctaColor)) errors.push('ctaColor must be a hex color like #B76E79');

    if (errors.length === 0) {
      const design = { ...DEFAULT_DESIGN, ...sanitizeDesign(body.design) };
      const headerText = (body.headerText || '').toString().trim().slice(0, 100);
      const ctaText = (body.ctaText || '').toString().trim().slice(0, 60);
      const ctaUrl = (body.ctaUrl || '').toString().trim().slice(0, 500);

      update.design = design;
      update.content = content;
      update.headerText = headerText;
      update.ctaText = ctaText;
      update.ctaColor = ctaColor;
      update.ctaUrl = ctaUrl;
      update.bodyHtml = renderDesignHtml({
        design,
        logoText: headerText,
        bodyText: content,
        bodyIsHtml: true,
        ctaText,
        ctaColor,
        ctaUrl,
      });
    }
  } else if (!partial || 'bodyHtml' in body) {
    const bodyHtml = (body.bodyHtml || '').toString();
    if (!bodyHtml.trim()) errors.push('bodyHtml is required');
    else {
      update.bodyHtml = bodyHtml;
      update.design = null;
      update.content = null;
      update.headerText = '';
      update.ctaText = '';
      update.ctaColor = '#B76E79';
      update.ctaUrl = '';
    }
  } else if (!partial) {
    errors.push('either bodyHtml, or design + content, is required');
  }

  return { errors, update };
}

/**
 * GET /api/admin/campaign-templates
 */
export async function listCampaignTemplates(req, res, next) {
  try {
    const templates = await CampaignTemplate.find({ workspaceId: req.workspaceId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ templates: templates.map(toPublicTemplate) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/campaign-templates
 * Body: { name, subject, bodyHtml, category? }
 */
export async function createCampaignTemplate(req, res, next) {
  try {
    const { errors, update } = validateFields(req.body || {});
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid template submission', details: errors });
    }

    const template = await CampaignTemplate.create({
      ...update,
      workspaceId: req.workspaceId,
      createdBy: req.user.id,
    });

    return res.status(201).json({ template: toPublicTemplate(template) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/campaign-templates/:id
 */
export async function updateCampaignTemplate(req, res, next) {
  try {
    const { id } = req.params;
    const { errors, update } = validateFields(req.body || {}, { partial: true });
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid template submission', details: errors });
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const template = await CampaignTemplate.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: update },
      { new: true }
    );

    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    return res.json({ template: toPublicTemplate(template) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/campaign-templates/:id/active
 * Body: { isActive }
 */
export async function setCampaignTemplateActive(req, res, next) {
  try {
    const { id } = req.params;
    const isActive = Boolean(req.body?.isActive);

    const template = await CampaignTemplate.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: { isActive } },
      { new: true }
    );

    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    return res.json({ template: toPublicTemplate(template) });
  } catch (err) {
    return next(err);
  }
}

export default {
  listCampaignTemplates,
  createCampaignTemplate,
  updateCampaignTemplate,
  setCampaignTemplateActive,
};
