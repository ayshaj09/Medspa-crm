import mongoose from 'mongoose';
import { Invoice, PaymentTransaction, Patient, Deal, PAYMENT_METHOD_VALUES } from '../models/index.js';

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
 * Body: { patientId, dealId?, description, quantity?, unitPrice, dueDate?, notes? }
 * Kept to a single line item for now - matches what the UI collects. If the
 * lead has procedureCompletedAt set, this is how the front desk turns it
 * into a real invoice (dealId links back so it drops off the "ready to
 * invoice" list).
 */
export async function createInvoice(req, res, next) {
  try {
    const { patientId, dealId, description, dueDate, notes } = req.body || {};
    const quantity = Number(req.body?.quantity) || 1;
    const unitPrice = Number(req.body?.unitPrice);

    const errors = [];
    if (!patientId || !mongoose.isValidObjectId(patientId)) errors.push('a valid patientId is required');
    if (!description || !description.toString().trim()) errors.push('description is required');
    if (!Number.isFinite(unitPrice) || unitPrice < 0) errors.push('unitPrice must be a non-negative number');
    if (dealId && !mongoose.isValidObjectId(dealId)) errors.push('dealId is invalid');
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

    const totalAmount = Math.round(quantity * unitPrice * 100) / 100;

    const invoice = await Invoice.create({
      workspaceId: req.workspaceId,
      patientId,
      dealId: dealId || null,
      lineItems: [{ description: description.toString().trim(), quantity, unitPrice, total: totalAmount }],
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

export default { listInvoices, createInvoice, recordPayment };
