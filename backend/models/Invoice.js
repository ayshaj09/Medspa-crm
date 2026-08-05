import mongoose from 'mongoose';
import { PAYMENT_METHOD_VALUES } from './PaymentTransaction.js';

const { Schema } = mongoose;

const INVOICE_STATUSES = ['unpaid', 'partially_paid', 'paid', 'refunded'];

const lineItemSchema = new Schema(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service' },
    description: String,
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  { _id: false }
);

const invoiceSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Appointment',
      index: true,
    },
    dealId: {
      type: Schema.Types.ObjectId,
      ref: 'Deal',
      default: null,
      index: true,
    },
    lineItems: [lineItemSchema],
    totalAmount: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: INVOICE_STATUSES,
      default: 'unpaid',
      required: true,
    },
    // Denormalized from the most recent PaymentTransaction, for a simple
    // ledger display column. PaymentTransaction remains the source of truth
    // for the full payment history/audit trail.
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHOD_VALUES,
      default: null,
    },
    dueDate: Date,
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: String,
  },
  { timestamps: true }
);

invoiceSchema.index({ workspaceId: 1, patientId: 1, createdAt: -1 });
invoiceSchema.index({ workspaceId: 1, status: 1 });
invoiceSchema.index({ workspaceId: 1, appointmentId: 1 });

export const INVOICE_STATUS_VALUES = INVOICE_STATUSES;
export default mongoose.model('Invoice', invoiceSchema);
