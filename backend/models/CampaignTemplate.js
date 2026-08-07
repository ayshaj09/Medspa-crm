import mongoose from 'mongoose';
import { DEFAULT_DESIGN } from '../services/emailDesignService.js';

const { Schema } = mongoose;

// Distinct from EmailTemplate (the single per-workspace confirmation-email
// branding used by emailService.js). This is a library of reusable,
// named templates for one-off campaigns and automated follow-ups.
const CAMPAIGN_TEMPLATE_CATEGORIES = ['operational', 'nurture', 'campaign', 'recall'];

const designSchema = new Schema(
  {
    headerBgColor: { type: String, trim: true, default: DEFAULT_DESIGN.headerBgColor },
    headerTextColor: { type: String, trim: true, default: DEFAULT_DESIGN.headerTextColor },
    borderColor: { type: String, trim: true, default: DEFAULT_DESIGN.borderColor },
    borderRadius: { type: String, enum: ['small', 'medium', 'large'], default: DEFAULT_DESIGN.borderRadius },
    bodyTextColor: { type: String, trim: true, default: DEFAULT_DESIGN.bodyTextColor },
    bodyAlign: { type: String, enum: ['left', 'center'], default: DEFAULT_DESIGN.bodyAlign },
    buttonShape: { type: String, enum: ['square', 'rounded', 'pill'], default: DEFAULT_DESIGN.buttonShape },
    fontFamily: { type: String, enum: ['serif', 'sans'], default: DEFAULT_DESIGN.fontFamily },
  },
  { _id: false }
);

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
    bodyHtml: { type: String, required: true },
    // Set together, only when this template was built with the visual
    // designer (as opposed to pasted/edited as raw HTML) - `bodyHtml` above
    // is always the actual generated/sendable HTML either way. `design` is
    // null for templates saved as raw HTML, which is how the editor knows
    // to reopen a template in "Custom HTML" mode instead of the designer.
    design: { type: designSchema, default: null },
    content: { type: String, default: null },
    // What actually renders inside the colored header bar (design.headerBgColor
    // / headerTextColor). Separate from `name`, which is just this template's
    // internal, admin-facing label in the template library list.
    headerText: { type: String, trim: true, maxlength: 100, default: '' },
    ctaText: { type: String, trim: true, maxlength: 60, default: '' },
    ctaColor: { type: String, trim: true, default: '#B76E79' },
    ctaUrl: { type: String, trim: true, maxlength: 500, default: '' },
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
