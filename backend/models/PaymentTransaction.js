import mongoose from 'mongoose';

const { Schema } = mongoose;

const PAYMENT_METHODS = [
  'credit_card',
  'cash',
  'stripe',
  'insurance',
  'package_credit',
];

const paymentTransactionSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    amountPaid: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },
    stripePaymentIntentId: { type: String, default: null },
    status: {
      type: String,
      enum: ['succeeded', 'pending', 'failed', 'refunded'],
      default: 'succeeded',
    },
    refundedAmount: { type: Number, default: 0, min: 0 },
    transactionDate: { type: Date, default: Date.now, required: true },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: String,
  },
  { timestamps: true }
);

paymentTransactionSchema.index({ workspaceId: 1, invoiceId: 1 });
paymentTransactionSchema.index({ workspaceId: 1, patientId: 1, transactionDate: -1 });
paymentTransactionSchema.index(
  { stripePaymentIntentId: 1 },
  { unique: true, sparse: true }
);

export const PAYMENT_METHOD_VALUES = PAYMENT_METHODS;
export default mongoose.model('PaymentTransaction', paymentTransactionSchema);
