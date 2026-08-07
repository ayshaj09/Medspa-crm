// Shared starting-point designs for both email design surfaces (the
// Confirmation Email tab and Campaign Templates' Design mode). Picking one
// only seeds local form state - nothing is saved until the editor's own
// Save/Create button is pressed.
// campaignUseCase/sampleSubject/sampleContent/sampleCtaText/campaignCategory
// are only used by Campaign Templates' "start from a premade template"
// gallery - they turn a design/color preset into a real, ready-to-send
// starter template (not just a color swatch), same as the Confirmation
// Email preset picker doubles as the visual starting point there.
export const EMAIL_DESIGN_PRESETS = [
  {
    id: 'classic-champagne',
    name: 'Classic Champagne',
    swatch: '#F9F6F0',
    ctaColor: '#B76E79',
    design: {
      headerBgColor: '#F9F6F0',
      headerTextColor: '#1A1A1A',
      borderColor: '#EAE1CF',
      borderRadius: 'medium',
      bodyTextColor: '#1A1A1A',
      bodyAlign: 'center',
      buttonShape: 'pill',
      fontFamily: 'serif',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'New Lead Welcome',
    campaignCategory: 'nurture',
    sampleSubject: 'Welcome to {{clinic.name}}, {{patient.firstName}}!',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>Thank you for your interest in {{clinic.name}}! We’re so glad you’re here. A member of our team will be in touch shortly to help you book your first visit.</div><div><br></div><div>Talk soon,</div><div>The {{clinic.name}} Team</div>',
    sampleCtaText: 'Book a Consultation',
  },
  {
    id: 'modern-sage',
    name: 'Modern Sage',
    swatch: '#4C7A5A',
    ctaColor: '#4C7A5A',
    design: {
      headerBgColor: '#E8EFE9',
      headerTextColor: '#1F2B22',
      borderColor: '#CFE0D2',
      borderRadius: 'medium',
      bodyTextColor: '#2B3A2E',
      bodyAlign: 'left',
      buttonShape: 'rounded',
      fontFamily: 'sans',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'Post-Treatment Follow-Up',
    campaignCategory: 'nurture',
    sampleSubject: 'How are you feeling, {{patient.firstName}}?',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>We hope you’re loving your results! It’s been a little while since your visit to {{clinic.name}}, and we wanted to check in.</div><div><br></div><div>If you have any questions about aftercare, or you’re ready to book your next appointment, we’re here to help.</div>',
    sampleCtaText: 'Book Your Next Visit',
  },
  {
    id: 'bold-rosegold',
    name: 'Bold Rosegold',
    swatch: '#B76E79',
    ctaColor: '#8C4A54',
    design: {
      headerBgColor: '#B76E79',
      headerTextColor: '#FFFFFF',
      borderColor: '#B76E79',
      borderRadius: 'large',
      bodyTextColor: '#2A2A2A',
      bodyAlign: 'center',
      buttonShape: 'pill',
      fontFamily: 'serif',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'Limited-Time Offer',
    campaignCategory: 'campaign',
    sampleSubject: 'A little something for you, {{patient.firstName}}',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>For a limited time, {{clinic.name}} is offering an exclusive deal on select treatments. Don’t miss your chance to save.</div><div><br></div><div>Book before the offer ends!</div>',
    sampleCtaText: 'Claim Your Offer',
  },
  {
    id: 'minimal-mono',
    name: 'Minimal Mono',
    swatch: '#111111',
    ctaColor: '#111111',
    design: {
      headerBgColor: '#FFFFFF',
      headerTextColor: '#111111',
      borderColor: '#E2E2E2',
      borderRadius: 'small',
      bodyTextColor: '#333333',
      bodyAlign: 'left',
      buttonShape: 'square',
      fontFamily: 'sans',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'Appointment Reminder',
    campaignCategory: 'operational',
    sampleSubject: 'See you soon, {{patient.firstName}}',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>This is a quick reminder about your upcoming appointment at {{clinic.name}} on {{appointment.date}}.</div><div><br></div><div>If you need to reschedule, just give us a call.</div>',
    sampleCtaText: '',
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    swatch: '#1A1A1A',
    ctaColor: '#1A1A1A',
    design: {
      headerBgColor: '#1A1A1A',
      headerTextColor: '#F5EFE3',
      borderColor: '#1A1A1A',
      borderRadius: 'small',
      bodyTextColor: '#1A1A1A',
      bodyAlign: 'left',
      buttonShape: 'square',
      fontFamily: 'serif',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'Monthly Newsletter',
    campaignCategory: 'campaign',
    sampleSubject: '{{clinic.name}} — This Month’s Highlights',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>Here’s what’s new at {{clinic.name}} this month - new treatments, tips, and a few things we think you’ll love.</div>',
    sampleCtaText: 'Read More',
  },
  {
    id: 'soft-blush',
    name: 'Soft Blush',
    swatch: '#C4677A',
    ctaColor: '#C4677A',
    design: {
      headerBgColor: '#FBEAEE',
      headerTextColor: '#7A2E3B',
      borderColor: '#F4D3DA',
      borderRadius: 'large',
      bodyTextColor: '#4A2530',
      bodyAlign: 'center',
      buttonShape: 'pill',
      fontFamily: 'serif',
    },
    sampleHeaderText: '{{clinic.name}}',
    campaignUseCase: 'We Miss You',
    campaignCategory: 'recall',
    sampleSubject: 'We miss you, {{patient.firstName}}!',
    sampleContent:
      '<div>Hi {{patient.firstName}},</div><div><br></div><div>It’s been a while since your last visit to {{clinic.name}}, and we’d love to see you again!</div><div><br></div><div>Book your next appointment and let’s keep that glow going.</div>',
    sampleCtaText: 'Book Now',
  },
];

export const BORDER_RADIUS_OPTIONS = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

export const BUTTON_SHAPE_OPTIONS = [
  { value: 'square', label: 'Square' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'pill', label: 'Pill' },
];

export const BODY_ALIGN_OPTIONS = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
];

export const FONT_FAMILY_OPTIONS = [
  { value: 'serif', label: 'Serif' },
  { value: 'sans', label: 'Sans-serif' },
];

export const DEFAULT_DESIGN = EMAIL_DESIGN_PRESETS[0].design;

const FONT_STACKS = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: 'Arial, Helvetica, sans-serif',
};
const BORDER_RADIUS_PX = { small: 8, medium: 16, large: 28 };
const BUTTON_SHAPE_PX = { square: 4, rounded: 12, pill: 999 };

// Client-side mirror of backend/services/emailDesignService.js's
// renderDesignHtml, used only to drive the live preview panels - the real
// send always renders server-side.
export function previewStyles(design) {
  const d = { ...DEFAULT_DESIGN, ...design };
  return {
    fontFamily: FONT_STACKS[d.fontFamily] || FONT_STACKS.serif,
    borderColor: d.borderColor,
    borderRadius: `${BORDER_RADIUS_PX[d.borderRadius] ?? BORDER_RADIUS_PX.large}px`,
    headerBgColor: d.headerBgColor,
    headerTextColor: d.headerTextColor,
    bodyTextColor: d.bodyTextColor,
    bodyAlign: d.bodyAlign,
    buttonRadius: `${BUTTON_SHAPE_PX[d.buttonShape] ?? BUTTON_SHAPE_PX.pill}px`,
  };
}
