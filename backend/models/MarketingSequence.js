import mongoose from 'mongoose';

const { Schema } = mongoose;

const TRIGGER_EVENTS = [
  'appointment_booked',
  'post_treatment',
  'form_submitted',
];

const sequenceStepSchema = new Schema(
  {
    stepNumber: { type: Number, required: true },
    delayHours: { type: Number, required: true, default: 0, min: 0 },
    subject: { type: String, required: true },
    bodyHtml: { type: String, required: true },
  },
  { _id: false }
);

const marketingSequenceSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: String,
    triggerEvent: {
      type: String,
      enum: TRIGGER_EVENTS,
      required: true,
    },
    steps: {
      type: [sequenceStepSchema],
      default: [],
      validate: {
        validator: (steps) => steps.length > 0,
        message: 'A marketing sequence must contain at least one step',
      },
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

marketingSequenceSchema.index({ workspaceId: 1, triggerEvent: 1 });
marketingSequenceSchema.index({ workspaceId: 1, isActive: 1 });

export const MARKETING_TRIGGER_EVENTS = TRIGGER_EVENTS;
export default mongoose.model('MarketingSequence', marketingSequenceSchema);
