import mongoose from 'mongoose';

const { Schema } = mongoose;

const serviceSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    serviceName: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    durationMinutes: { type: Number, required: true, min: 5 },
    price: { type: Number, required: true, min: 0 },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    isActive: { type: Boolean, default: true },
    requiresConsultation: { type: Boolean, default: false },
    bufferMinutesBefore: { type: Number, default: 0 },
    bufferMinutesAfter: { type: Number, default: 0 },
    color: String, // for calendar UI display
  },
  { timestamps: true }
);

serviceSchema.index({ workspaceId: 1, category: 1 });
serviceSchema.index({ workspaceId: 1, isActive: 1 });

export default mongoose.model('Service', serviceSchema);
