import mongoose from 'mongoose';

const { Schema } = mongoose;

const DEAL_STAGES = [
  'new_lead',
  'contacted',
  'consultation_scheduled',
  'proposal_sent',
  'won',
  'lost',
];

const DEAL_SOURCES = [
  'public_booking_widget',
  'manual',
  'referral',
  'marketing_campaign',
  'walk_in',
];

// Day-of-visit workflow for the front desk (check-in, in-treatment,
// completed, no-show) - distinct from `stage`, which tracks CRM pipeline
// progress rather than what's happening with a patient physically in-clinic
// today.
const VISIT_STATUSES = ['scheduled', 'checked_in', 'in_treatment', 'completed', 'no_show'];

const beforeAfterImageSchema = new Schema({
  url: { type: String, required: true },
  type: { type: String, enum: ['before', 'after'], required: true },
  caption: { type: String, default: '' },
  uploadedAt: { type: Date, default: Date.now },
});

const dealSchema = new Schema(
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
    dealName: { type: String, required: true, trim: true },
    stage: {
      type: String,
      enum: DEAL_STAGES,
      default: 'new_lead',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: DEAL_SOURCES,
      default: 'manual',
    },
    interestedServices: [
      {
        serviceId: { type: Schema.Types.ObjectId, ref: 'Service', default: null },
        serviceName: { type: String, required: true, trim: true },
      },
    ],
    // What the practitioner actually performed, filled in when marking the
    // procedure complete - distinct from interestedServices (what the
    // patient asked about at intake). This is what front desk should bill.
    performedServices: [
      {
        serviceId: { type: Schema.Types.ObjectId, ref: 'Service', default: null },
        serviceName: { type: String, required: true, trim: true },
      },
    ],
    estimatedValue: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scheduledAt: { type: Date, default: null },
    visitStatus: {
      type: String,
      enum: VISIT_STATUSES,
      default: 'scheduled',
    },
    beforeAfterImages: [beforeAfterImageSchema],
    procedureNotes: { type: String, default: '' },
    procedureCompletedAt: { type: Date, default: null },
    lastContactedAt: Date,
    closedAt: Date,
    // Independent of stage - a lead can be archived at any stage (won,
    // lost, or otherwise) to clear it out of the active pipeline views
    // without deleting its history.
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

dealSchema.index({ workspaceId: 1, stage: 1, createdAt: -1 });
dealSchema.index({ workspaceId: 1, patientId: 1 });
dealSchema.index({ workspaceId: 1, isArchived: 1 });

export const DEAL_STAGE_VALUES = DEAL_STAGES;
export const DEAL_SOURCE_VALUES = DEAL_SOURCES;
export const VISIT_STATUS_VALUES = VISIT_STATUSES;
export default mongoose.model('Deal', dealSchema);
