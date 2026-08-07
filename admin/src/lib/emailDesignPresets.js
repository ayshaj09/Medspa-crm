// Shared starting-point designs for both email design surfaces (the
// Confirmation Email tab and Campaign Templates' Design mode). Picking one
// only seeds local form state - nothing is saved until the editor's own
// Save/Create button is pressed.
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
