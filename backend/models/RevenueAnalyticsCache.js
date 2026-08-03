import mongoose from 'mongoose';

const { Schema } = mongoose;

const revenueAnalyticsCacheSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    // Represents the day this aggregate covers (stored at midnight UTC)
    date: { type: Date, required: true },
    totalRevenue: { type: Number, default: 0, min: 0 },
    completedAppointments: { type: Number, default: 0, min: 0 },
    cancelledAppointments: { type: Number, default: 0, min: 0 },
    noShowAppointments: { type: Number, default: 0, min: 0 },
    newPatients: { type: Number, default: 0, min: 0 },
    topServiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One aggregate row per workspace per day
revenueAnalyticsCacheSchema.index({ workspaceId: 1, date: 1 }, { unique: true });

export default mongoose.model('RevenueAnalyticsCache', revenueAnalyticsCacheSchema);
