import mongoose from 'mongoose';

const { Schema } = mongoose;

const clinicSettingsSchema = new Schema(
  {
    timezone: { type: String, default: 'UTC' },
    businessHours: [
      {
        dayOfWeek: { type: Number, min: 0, max: 6 }, // 0 = Sunday
        openTime: String, // '09:00'
        closeTime: String, // '17:00'
        isClosed: { type: Boolean, default: false },
      },
    ],
    currency: { type: String, default: 'USD' },
    logoUrl: String,
    brandColor: String,
    address: {
      line1: String,
      line2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
    },
    phone: String,
    cancellationPolicyHours: { type: Number, default: 24 },
    // Where new-lead alerts from the public booking widget are sent
    notificationEmail: { type: String, lowercase: true, trim: true, default: null },
  },
  { _id: false }
);

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    subdomain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Subdomain may only contain lowercase letters, numbers, and hyphens'],
    },
    clinicSettings: { type: clinicSettingsSchema, default: () => ({}) },
    stripeAccountId: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    planTier: {
      type: String,
      enum: ['trial', 'starter', 'growth', 'enterprise'],
      default: 'trial',
    },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Workspace', workspaceSchema);
