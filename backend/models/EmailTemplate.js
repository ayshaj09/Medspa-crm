import mongoose from 'mongoose';

const { Schema } = mongoose;

export const DEFAULT_EMAIL_TEMPLATE = {
  logoText: '',
  bodyTemplate:
    "Hi {{patient_name}}, thanks for reaching out to {{clinic_name}}! We've received your details and a member of our team will contact you shortly. Your appointment is scheduled for {{appointment_date}}.",
  ctaText: 'Visit Our Website',
  ctaColor: '#B76E79',
  ctaUrl: '',
};

const emailTemplateSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    logoText: { type: String, trim: true, maxlength: 100, default: DEFAULT_EMAIL_TEMPLATE.logoText },
    bodyTemplate: { type: String, maxlength: 4000, default: DEFAULT_EMAIL_TEMPLATE.bodyTemplate },
    ctaText: { type: String, trim: true, maxlength: 60, default: DEFAULT_EMAIL_TEMPLATE.ctaText },
    ctaColor: {
      type: String,
      trim: true,
      default: DEFAULT_EMAIL_TEMPLATE.ctaColor,
      match: [/^#[0-9a-fA-F]{6}$/, 'ctaColor must be a hex color like #B76E79'],
    },
    ctaUrl: { type: String, trim: true, maxlength: 500, default: DEFAULT_EMAIL_TEMPLATE.ctaUrl },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('EmailTemplate', emailTemplateSchema);
