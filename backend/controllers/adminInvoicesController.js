import mongoose from 'mongoose';
import { Invoice, PaymentTransaction, Patient, Deal, PAYMENT_METHOD_VALUES } from '../models/index.js';
import { createInvoiceCheckoutSession } from '../services/stripeService.js';

function toPublicInvoice(invoice) {
  const patient = invoice.patientId;
  const isOverdue =
    invoice.status !== 'paid' && invoice.status !== 'refunded' && invoice.dueDate && new Date(invoice.dueDate) < new Date();

  return {
    id: invoice._id.toString(),
    patientId: patient?._id?.toString() || null,
    patientName: patient ? `${patient.firstName} ${patient.lastName}`.trim() : 'Unknown patient',
    dealId: invoice.dealId ? invoice.dealId.toString() : null,
    service: (invoice.lineItems || []).map((li) => li.description).join(', ') || '—',
    lineItems: invoice.lineItems || [],
    totalAmount: invoice.totalAmount,
    amountPaid: invoice.amountPaid,
    balanceDue: invoice.balanceDue,
    status: isOverdue ? 'overdue' : invoice.status,
    paymentMethod: invoice.paymentMethod,
    dueDate: invoice.dueDate,
    notes: invoice.notes || '',
    createdAt: invoice.createdAt,
  };
}

/**
 * GET /api/admin/invoices
 */
export async function listInvoices(req, res, next) {
  try {
    const invoices = await Invoice.find({ workspaceId: req.workspaceId })
      .populate('patientId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ invoices: invoices.map(toPublicInvoice) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/invoices
 * Body: { patientId, dealId?, lineItems: [{ serviceId?, description, quantity?, unitPrice }], dueDate?, notes? }
 * Accepts multiple line items so a single invoice can bill several
 * treatments at once. If the lead has procedureCompletedAt set, this is how
 * the front desk turns it into a real invoice (dealId links back so it drops
 * off the "ready to invoice" list).
 */
export async function createInvoice(req, res, next) {
  try {
    const { patientId, dealId, dueDate, notes } = req.body || {};
    const rawLineItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];

    const errors = [];
    if (!patientId || !mongoose.isValidObjectId(patientId)) errors.push('a valid patientId is required');
    if (dealId && !mongoose.isValidObjectId(dealId)) errors.push('dealId is invalid');
    if (rawLineItems.length === 0) errors.push('at least one line item is required');

    const lineItems = [];
    rawLineItems.forEach((item, i) => {
      const description = (item?.description || '').toString().trim();
      const quantity = Number(item?.quantity) || 1;
      const unitPrice = Number(item?.unitPrice);
      const serviceId = item?.serviceId && mongoose.isValidObjectId(item.serviceId) ? item.serviceId : undefined;

      if (!description) errors.push(`line item ${i + 1}: description is required`);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) errors.push(`line item ${i + 1}: unitPrice must be a non-negative number`);
      if (!Number.isInteger(quantity) || quantity < 1) errors.push(`line item ${i + 1}: quantity must be a whole number of at least 1`);

      if (description && Number.isFinite(unitPrice) && unitPrice >= 0 && Number.isInteger(quantity) && quantity >= 1) {
        lineItems.push({ serviceId, description, quantity, unitPrice, total: Math.round(quantity * unitPrice * 100) / 100 });
      }
    });

    if (errors.length) {
      return res.status(400).json({ error: 'Invalid invoice submission', details: errors });
    }

    const patient = await Patient.findOne({ _id: patientId, workspaceId: req.workspaceId });
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found in this workspace' });
    }

    if (dealId) {
      const deal = await Deal.findOne({ _id: dealId, workspaceId: req.workspaceId });
      if (!deal) {
        return res.status(404).json({ error: 'Lead not found in this workspace' });
      }
    }

    const totalAmount = Math.round(lineItems.reduce((sum, li) => sum + li.total, 0) * 100) / 100;

    const invoice = await Invoice.create({
      workspaceId: req.workspaceId,
      patientId,
      dealId: dealId || null,
      lineItems,
      totalAmount,
      balanceDue: totalAmount,
      dueDate: dueDate || null,
      notes: notes || '',
      issuedBy: req.user.id,
    });

    const populated = await invoice.populate('patientId', 'firstName lastName email');

    return res.status(201).json({ invoice: toPublicInvoice(populated.toObject()) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/invoices/:id/payment
 * Body: { amountPaid, paymentMethod, notes? }
 * Records a PaymentTransaction (audit trail) and updates the invoice's
 * running amountPaid/balanceDue/status + denormalized paymentMethod.
 */
export async function recordPayment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid invoice id' });
    }

    const amountPaid = Number(req.body?.amountPaid);
    const paymentMethod = req.body?.paymentMethod;

    if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
      return res.status(400).json({ error: 'amountPaid must be a positive number' });
    }
    if (!PAYMENT_METHOD_VALUES.includes(paymentMethod)) {
      return res.status(400).json({ error: `paymentMethod must be one of: ${PAYMENT_METHOD_VALUES.join(', ')}` });
    }

    const invoice = await Invoice.findOne({ _id: id, workspaceId: req.workspaceId });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    await PaymentTransaction.create({
      workspaceId: req.workspaceId,
      invoiceId: invoice._id,
      patientId: invoice.patientId,
      amountPaid,
      paymentMethod,
      processedBy: req.user.id,
      notes: req.body?.notes || '',
    });

    invoice.amountPaid = Math.min(invoice.totalAmount, invoice.amountPaid + amountPaid);
    invoice.balanceDue = Math.max(0, invoice.totalAmount - invoice.amountPaid);
    invoice.status = invoice.balanceDue === 0 ? 'paid' : 'partially_paid';
    invoice.paymentMethod = paymentMethod;
    await invoice.save();

    const populated = await invoice.populate('patientId', 'firstName lastName email');

    return res.json({ invoice: toPublicInvoice(populated.toObject()) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/invoices/:id/checkout-session
 * Creates a Stripe Checkout Session for the invoice's outstanding balance
 * and returns its hosted URL. The invoice itself isn't marked paid here -
 * that happens when the Stripe webhook receives checkout.session.completed.
 */
export async function createCheckoutSession(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid invoice id' });
    }

    const invoice = await Invoice.findOne({ _id: id, workspaceId: req.workspaceId }).populate(
      'patientId',
      'firstName lastName email'
    );

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    if (invoice.balanceDue <= 0) {
      return res.status(400).json({ error: 'This invoice has no outstanding balance' });
    }

    const session = await createInvoiceCheckoutSession({
      invoice,
      patient: invoice.patientId,
      workspace: req.workspace,
    });

    return res.json({ url: session.url });
  } catch (err) {
    if (err.message === 'STRIPE_SECRET_KEY is not set') {
      return res.status(503).json({ error: 'Stripe is not configured for this server' });
    }
    return next(err);
  }
}

export default { listInvoices, createInvoice, recordPayment, createCheckoutSession };
