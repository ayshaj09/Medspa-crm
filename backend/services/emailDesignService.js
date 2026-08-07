// Shared HTML renderer for both "email design" surfaces in the admin app:
// the single per-workspace confirmation email (EmailTemplate) and the
// reusable Campaign Templates library (CampaignTemplate, used by one-off
// campaigns and drip sequences). Keeping this in one place means both stay
// visually consistent and a style tweak never has to be made twice.
//
// `design` is pure style/theme (colors, shape, font) - deliberately separate
// from content (logoText/bodyText/ctaText/ctaUrl/footerText) so the same
// design object can be reused across templates with different copy.

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const BORDER_RADIUS_VALUES = ['small', 'medium', 'large'];
const BORDER_RADIUS_PX = { small: 8, medium: 16, large: 28 };

const BUTTON_SHAPE_VALUES = ['square', 'rounded', 'pill'];
const BUTTON_SHAPE_PX = { square: 4, rounded: 12, pill: 999 };

const BODY_ALIGN_VALUES = ['left', 'center'];

const FONT_FAMILY_VALUES = ['serif', 'sans'];
const FONT_STACKS = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "Arial, Helvetica, sans-serif",
};

// Matches the look every confirmation email has always had, so a template
// with no saved `design` (i.e. every workspace before this feature shipped)
// renders pixel-identical to before.
export const DEFAULT_DESIGN = {
  headerBgColor: '#F9F6F0',
  headerTextColor: '#1A1A1A',
  borderColor: '#EAE1CF',
  borderRadius: 'medium',
  bodyTextColor: '#1A1A1A',
  bodyAlign: 'center',
  buttonShape: 'pill',
  fontFamily: 'serif',
};

export function isValidDesign(design) {
  if (!design || typeof design !== 'object') return false;
  return (
    HEX_COLOR_PATTERN.test(design.headerBgColor) &&
    HEX_COLOR_PATTERN.test(design.headerTextColor) &&
    HEX_COLOR_PATTERN.test(design.borderColor) &&
    HEX_COLOR_PATTERN.test(design.bodyTextColor) &&
    BORDER_RADIUS_VALUES.includes(design.borderRadius) &&
    BODY_ALIGN_VALUES.includes(design.bodyAlign) &&
    BUTTON_SHAPE_VALUES.includes(design.buttonShape) &&
    FONT_FAMILY_VALUES.includes(design.fontFamily)
  );
}

function escapeAttr(value) {
  return (value || '').toString().replace(/"/g, '&quot;');
}

/**
 * Renders one design + a set of content strings into a full inline-styled
 * HTML email body. `bodyText` may contain literal {{merge.tags}} - they're
 * passed through untouched here and substituted later at actual send time
 * (renderMergeTags / renderTemplateString), same as before this feature.
 */
export function renderDesignHtml({
  design = DEFAULT_DESIGN,
  logoText = '',
  bodyText = '',
  // Confirmation email body copy is plain text (newlines only, no markup),
  // so it needs white-space:pre-wrap to preserve line breaks. Campaign
  // Templates' Design mode body comes from a rich-text editor and is
  // already real HTML (its own <div>/<br>/<b> etc.), which pre-wrap would
  // double-space - set true for that case.
  bodyIsHtml = false,
  ctaText = '',
  ctaColor = '#B76E79',
  ctaUrl = '',
  footerText = '',
}) {
  const d = { ...DEFAULT_DESIGN, ...design };
  const fontStack = FONT_STACKS[d.fontFamily] || FONT_STACKS.serif;
  const radiusPx = BORDER_RADIUS_PX[d.borderRadius] ?? BORDER_RADIUS_PX.large;
  const buttonRadiusPx = BUTTON_SHAPE_PX[d.buttonShape] ?? BUTTON_SHAPE_PX.pill;

  const bodyMarkup = bodyIsHtml
    ? `<div style="font-size: 15px; line-height: 1.6; margin: 0 0 24px; color: ${d.bodyTextColor};">${bodyText}</div>`
    : `<p style="font-size: 15px; line-height: 1.6; white-space: pre-wrap; margin: 0 0 24px; color: ${d.bodyTextColor};">${bodyText}</p>`;

  const ctaMarkup = ctaText
    ? ctaUrl
      ? `<a href="${escapeAttr(ctaUrl)}" style="display: inline-block; background: ${ctaColor}; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: ${buttonRadiusPx}px; font-size: 14px; font-weight: 600; font-family: ${fontStack};">${ctaText}</a>`
      : `<span style="display: inline-block; background: ${ctaColor}; color: #ffffff; padding: 12px 28px; border-radius: ${buttonRadiusPx}px; font-size: 14px; font-weight: 600; font-family: ${fontStack};">${ctaText}</span>`
    : '';

  const footerMarkup = footerText
    ? `<p style="margin: 20px 0 0; font-size: 12px; color: #94a3b8;">${footerText}</p>`
    : '';

  return `
    <div style="font-family: ${fontStack}; color: ${d.bodyTextColor}; max-width: 480px; margin: 0 auto; border: 1px solid ${d.borderColor}; border-radius: ${radiusPx}px; overflow: hidden;">
      <div style="background: ${d.headerBgColor}; color: ${d.headerTextColor}; text-align: center; padding: 24px 16px; font-size: 20px; font-weight: 600;">
        ${logoText}
      </div>
      <div style="padding: 32px 28px; text-align: ${d.bodyAlign};">
        ${bodyMarkup}
        ${ctaMarkup}
        ${footerMarkup}
      </div>
    </div>
  `;
}

export const DESIGN_FIELD_VALUES = {
  borderRadius: BORDER_RADIUS_VALUES,
  buttonShape: BUTTON_SHAPE_VALUES,
  bodyAlign: BODY_ALIGN_VALUES,
  fontFamily: FONT_FAMILY_VALUES,
};

const DESIGN_HEX_FIELDS = ['headerBgColor', 'headerTextColor', 'borderColor', 'bodyTextColor'];
const DESIGN_ENUM_FIELDS = ['borderRadius', 'bodyAlign', 'buttonShape', 'fontFamily'];

/**
 * Shared by both admin controllers (EmailTemplate and CampaignTemplate) that
 * accept a `design` payload from the editor. Returns only the recognized,
 * valid keys - anything unrecognized/invalid is silently dropped rather than
 * rejecting the whole save, since every design field has a sane default.
 */
export function sanitizeDesign(rawDesign) {
  if (!rawDesign || typeof rawDesign !== 'object') return {};
  const design = {};
  for (const field of DESIGN_HEX_FIELDS) {
    if (HEX_COLOR_PATTERN.test(rawDesign[field])) design[field] = rawDesign[field];
  }
  for (const field of DESIGN_ENUM_FIELDS) {
    if (DESIGN_FIELD_VALUES[field]?.includes(rawDesign[field])) design[field] = rawDesign[field];
  }
  return design;
}

export default { DEFAULT_DESIGN, isValidDesign, renderDesignHtml, DESIGN_FIELD_VALUES, sanitizeDesign };
