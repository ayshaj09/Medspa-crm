import { CampaignTemplate, CAMPAIGN_TEMPLATE_CATEGORY_VALUES } from '../models/index.js';

function toPublicTemplate(t) {
  return {
    id: t._id.toString(),
    name: t.name,
    subject: t.subject,
    bodyHtml: t.bodyHtml,
    category: t.category,
    isActive: t.isActive,
    createdAt: t.createdAt,
  };
}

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
  if (!partial || 'bodyHtml' in body) {
    const bodyHtml = (body.bodyHtml || '').toString();
    if (!bodyHtml.trim()) errors.push('bodyHtml is required');
    else update.bodyHtml = bodyHtml;
  }
  if ('category' in body) {
    if (!CAMPAIGN_TEMPLATE_CATEGORY_VALUES.includes(body.category)) {
      errors.push(`category must be one of: ${CAMPAIGN_TEMPLATE_CATEGORY_VALUES.join(', ')}`);
    } else {
      update.category = body.category;
    }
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
