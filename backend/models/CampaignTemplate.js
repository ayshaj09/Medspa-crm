import mongoose from 'mongoose';

const { Schema } = mongoose;

// Distinct from EmailTemplate (the single per-workspace confirmation-email
// branding used by emailService.js). This is a library of reusable,
// named templates for one-off campaigns and automated follow-ups.
const CAMPAIGN_TEMPLATE_CATEGORIES = ['operational', 'nurture', 'campaign', 'recall'];

const campaignTemplateSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    subject: { type: String, required: true, trim: true, maxlength: 300 },
    // Built with the drag-and-drop email builder (admin/src/components/email-builder) -
    // this is the full generated, sendable HTML. It ends with a
    // `<!-- EMAIL_BUILDER_DATA:{...} -->` comment the builder uses to
    // reconstruct blocks when a template is reopened for editing.
    bodyHtml: { type: String, required: true },
    category: {
      type: String,
      enum: CAMPAIGN_TEMPLATE_CATEGORIES,
      default: 'campaign',
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

campaignTemplateSchema.index({ workspaceId: 1, category: 1 });

export const CAMPAIGN_TEMPLATE_CATEGORY_VALUES = CAMPAIGN_TEMPLATE_CATEGORIES;
export default mongoose.model('CampaignTemplate', campaignTemplateSchema);
