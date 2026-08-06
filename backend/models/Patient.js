import mongoose from 'mongoose';

const { Schema } = mongoose;

const emergencyContactSchema = new Schema(
  {
    name: String,
    relationship: String,
    phone: String,
  },
  { _id: false }
);

const patientSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    dob: Date,
    gender: {
      type: String,
      enum: ['female', 'male', 'non_binary', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    medicalHistoryNotes: { type: String, default: '' },
    allergies: [String],
    emergencyContact: { type: emergencyContactSchema, default: () => ({}) },
    // Flexible per-workspace custom intake fields (e.g. "referral source")
    customFields: {
      type: Map,
      of: Schema.Types.Mixed,
      default: () => new Map(),
    },
    tags: [String],
    isActive: { type: Boolean, default: true },
    // Marketing-campaign opt-out. Distinct from isActive (a patient can be
    // active/current but still opt out of marketing emails).
    emailUnsubscribed: { type: Boolean, default: false },
    profileImageUrl: String,
    notes: String,
  },
  { timestamps: true }
);

patientSchema.index({ workspaceId: 1, lastName: 1, firstName: 1 });
patientSchema.index({ workspaceId: 1, email: 1 });
patientSchema.index({ workspaceId: 1, phone: 1 });

export default mongoose.model('Patient', patientSchema);
