import { Service } from '../models/index.js';

function toPublicService(service) {
  return {
    id: service._id.toString(),
    name: service.serviceName,
    description: service.description || '',
    durationMinutes: service.durationMinutes,
    price: service.price,
    category: service.category,
    requiresConsultation: service.requiresConsultation,
    isActive: service.isActive,
  };
}

function validateServiceFields(body, { partial } = {}) {
  const errors = [];
  const update = {};

  if (!partial || 'serviceName' in body) {
    const serviceName = (body.serviceName || '').toString().trim();
    if (!serviceName) errors.push('serviceName is required');
    else update.serviceName = serviceName;
  }

  if (!partial || 'durationMinutes' in body) {
    const durationMinutes = Number(body.durationMinutes);
    if (!Number.isFinite(durationMinutes) || durationMinutes < 5) {
      errors.push('durationMinutes must be a number of at least 5');
    } else {
      update.durationMinutes = durationMinutes;
    }
  }

  if (!partial || 'price' in body) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      errors.push('price must be a non-negative number');
    } else {
      update.price = price;
    }
  }

  if ('description' in body) update.description = (body.description || '').toString().slice(0, 1000);
  if ('category' in body) update.category = (body.category || 'General').toString().trim() || 'General';
  if ('requiresConsultation' in body) update.requiresConsultation = Boolean(body.requiresConsultation);

  return { errors, update };
}

/**
 * GET /api/admin/services
 * Returns every service (active and inactive) for the workspace's price
 * list / management page. Callers that only want bookable services (e.g.
 * the invoice price-list picker) should filter on isActive client-side.
 */
export async function listServices(req, res, next) {
  try {
    const services = await Service.find({ workspaceId: req.workspaceId })
      .sort({ category: 1, serviceName: 1 })
      .lean();

    return res.json({ services: services.map(toPublicService) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/services
 * Body: { serviceName, durationMinutes, price, description?, category?, requiresConsultation? }
 * Restricted to owner/admin upstream - this is the workspace's price list.
 */
export async function createService(req, res, next) {
  try {
    const { errors, update } = validateServiceFields(req.body || {});
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid service submission', details: errors });
    }

    const service = await Service.create({ ...update, workspaceId: req.workspaceId });

    return res.status(201).json({ service: toPublicService(service) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/services/:id
 * Body: any subset of { serviceName, durationMinutes, price, description, category, requiresConsultation }
 */
export async function updateService(req, res, next) {
  try {
    const { id } = req.params;
    const { errors, update } = validateServiceFields(req.body || {}, { partial: true });
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid service submission', details: errors });
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const service = await Service.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: update },
      { new: true }
    );

    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    return res.json({ service: toPublicService(service) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/services/:id/active
 * Body: { isActive }
 * Soft delete - keeps historical invoices/leads that reference this service
 * intact instead of removing it outright.
 */
export async function setServiceActive(req, res, next) {
  try {
    const { id } = req.params;
    const isActive = Boolean(req.body?.isActive);

    const service = await Service.findOneAndUpdate(
      { _id: id, workspaceId: req.workspaceId },
      { $set: { isActive } },
      { new: true }
    );

    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    return res.json({ service: toPublicService(service) });
  } catch (err) {
    return next(err);
  }
}

export default { listServices, createService, updateService, setServiceActive };
