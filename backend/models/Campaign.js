import mongoose from 'mongoose';

const { Schema } = mongoose;

const CAMPAIGN_STATUSES = ['draft', 'scheduled', 'processing', 'completed'];

const targetSegmentSchema = new Schema(
  {
    tags: { type: [String], default: [] },
    leadStatus: { type: String, default: '' },
    serviceCategory: { type: String, default: '' },
    minDaysSinceLastVisit: { type: Number, default: null },
    excludeBounced: { type: Boolean, default: true },
    excludeUnsubscribed: { type: Boolean, default: true },
  },
  { _id: false }
);

const campaignSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    templateId: {
      type: Schema.Types.ObjectId,
      ref: 'CampaignTemplate',
      required: true,
    },
    targetSegment: { type: targetSegmentSchema, default: () => ({}) },
    scheduledAt: { type: Date, default: null },
    status: {
      type: String,
      enum: CAMPAIGN_STATUSES,
      default: 'draft',
      required: true,
    },
    stats: {
      // Segment size at send time - the denominator the progress bar needs.
      totalRecipients: { type: Number, default: 0 },
      totalSent: { type: Number, default: 0 },
      totalOpened: { type: Number, default: 0 },
      totalBounced: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

campaignSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });

export const CAMPAIGN_STATUS_VALUES = CAMPAIGN_STATUSES;
export default mongoose.model('Campaign', campaignSchema);
