import mongoose from 'mongoose';

const { Schema } = mongoose;

const ENROLLMENT_STATUSES = ['active', 'completed', 'stopped_opened', 'stopped_bounced'];
const STEP_STATUSES = ['pending', 'sent', 'skipped', 'failed'];

const enrollmentStepSchema = new Schema(
  {
    stepNumber: { type: Number, required: true },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: STEP_STATUSES, default: 'pending' },
    sentAt: { type: Date, default: null },
    emailLogId: { type: Schema.Types.ObjectId, ref: 'EmailLog', default: null },
  },
  { _id: false }
);

// One row per (sequence, patient) - tracks a single patient's progress
// through a MarketingSequence's steps. "open = stop": the instant any sent
// step is opened, status flips to 'stopped_opened' and remaining pending
// steps are left untouched by the tick (see sequenceService.runSequenceTick,
// which only ever processes status:'active' enrollments).
const sequenceEnrollmentSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    sequenceId: {
      type: Schema.Types.ObjectId,
      ref: 'MarketingSequence',
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    dealId: {
      type: Schema.Types.ObjectId,
      ref: 'Deal',
      default: null,
    },
    status: {
      type: String,
      enum: ENROLLMENT_STATUSES,
      default: 'active',
      required: true,
    },
    enrolledAt: { type: Date, default: Date.now },
    steps: { type: [enrollmentStepSchema], default: [] },
  },
  { timestamps: true }
);

// Enroll-once per (sequence, patient) - re-firing the same trigger event for
// a patient who's already enrolled is a no-op, not a duplicate drip.
sequenceEnrollmentSchema.index({ sequenceId: 1, patientId: 1 }, { unique: true });
sequenceEnrollmentSchema.index({ workspaceId: 1, status: 1 });
sequenceEnrollmentSchema.index({ status: 1, 'steps.status': 1, 'steps.scheduledAt': 1 });

export const SEQUENCE_ENROLLMENT_STATUS_VALUES = ENROLLMENT_STATUSES;
export const SEQUENCE_STEP_STATUS_VALUES = STEP_STATUSES;
export default mongoose.model('SequenceEnrollment', sequenceEnrollmentSchema);
