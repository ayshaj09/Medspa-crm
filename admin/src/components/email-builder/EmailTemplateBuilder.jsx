/**
 * EmailTemplateBuilder — a self-contained, drag-and-drop email template builder.
 *
 * Portable: the only runtime dependencies are React, framer-motion, @dnd-kit
 * (core / sortable / utilities) and lucide-react. No app-specific imports.
 * Drop this folder into any React + Tailwind project.
 *
 *   npm i framer-motion @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities lucide-react
 *
 * Tailwind is used for layout/styling classes, so the host app must have Tailwind
 * configured. Colors are plain CSS values, so no custom theme tokens are required.
 *
 * ── Usage ──────────────────────────────────────────────────────────────────
 *   import EmailTemplateBuilder from './components/email-builder/EmailTemplateBuilder';
 *
 *   const [open, setOpen] = useState(false);
 *   const [editing, setEditing] = useState(null); // an existing template, or null
 *
 *   <EmailTemplateBuilder
 *     open={open}
 *     initialData={editing}                 // { name, subject, category, variables[], active, body } | null
 *     dark={false}                          // optional theme flag
 *     onClose={() => setOpen(false)}
 *     onSave={async (payload) => {          // payload: { name, subject, body(html), category, active, variables[] }
 *       await api.saveTemplate(payload);
 *       setOpen(false);
 *     }}
 *     onError={(msg) => console.warn(msg)}  // optional; internal banner shows too
 *     categories={CUSTOM_CATEGORIES}        // optional override, see DEFAULT_CATEGORIES
 *     presets={CUSTOM_PRESETS}              // optional override, see DEFAULT_PRESETS
 *   />
 *
 * The generated `body` embeds a `<!-- EMAIL_BUILDER_DATA:{...} -->` comment so the
 * builder can re-open and edit a saved template losslessly (pass it back as
 * `initialData.body`). Use the exported `parseBuilderBlocks()` / `generateEmailHtml()`
 * if you need to read or render blocks outside the component.
 */
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, X, GripVertical, Type, Image, MousePointer, Minus, ArrowUpDown, Heading, Eye,
  ChevronUp, ChevronDown, AlignLeft, AlignCenter, AlignRight,
  Bold, Italic, Underline, Strikethrough, Link2, PanelTop, PanelBottom,
} from 'lucide-react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

/* ═══════════════════════════════════════════════════════
   Tiny classnames helper (no external dep)
   ═══════════════════════════════════════════════════════ */
const cn = (...args) => args.filter(Boolean).join(' ');

/* ═══════════════════════════════════════════════════════
   CONSTANTS (all overridable via props where it makes sense)
   ═══════════════════════════════════════════════════════ */

export const DEFAULT_CATEGORIES = [
  { value: 'operational', label: 'Operational' },
  { value: 'nurture', label: 'Nurture' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'recall', label: 'Recall' },
];

const BLOCK_TYPES = [
  { type: 'header', label: 'Header', icon: PanelTop, desc: 'Email header' },
  { type: 'heading', label: 'Heading', icon: Heading, desc: 'Title text' },
  { type: 'text', label: 'Text', icon: Type, desc: 'Paragraph' },
  { type: 'image', label: 'Image', icon: Image, desc: 'Full-width' },
  { type: 'button', label: 'Button', icon: MousePointer, desc: 'Call to action' },
  { type: 'divider', label: 'Divider', icon: Minus, desc: 'Line' },
  { type: 'spacer', label: 'Spacer', icon: ArrowUpDown, desc: 'Space' },
  { type: 'footer', label: 'Footer', icon: PanelBottom, desc: 'Email footer' },
];

/* ── Font color presets (grouped) ── */
const FONT_COLOR_GROUPS = [
  { label: 'Neutrals', colors: ['#000000', '#1e293b', '#334155', '#475569', '#64748b', '#94a3b8', '#cbd5e1', '#ffffff'] },
  { label: 'Brand', colors: ['#0a9d42', '#059669', '#065f46', '#14532d', '#078434', '#10b981', '#34d399', '#6ee7b7'] },
  { label: 'Blues', colors: ['#1e3a5f', '#1e40af', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#1877F2', '#0A66C2'] },
  { label: 'Purples', colors: ['#4c1d95', '#5b21b6', '#7c3aed', '#8b5cf6', '#a78bfa', '#c4b5fd', '#6366f1', '#818cf8'] },
  { label: 'Reds & Warm', colors: ['#7f1d1d', '#991b1b', '#dc2626', '#ef4444', '#f97316', '#f59e0b', '#ea580c', '#EC4899'] },
  { label: 'Greens', colors: ['#14532d', '#166534', '#16a34a', '#22c55e', '#4ade80', '#86efac', '#0d9488', '#2dd4bf'] },
];

/* ── Background color presets (grouped) ── */
const BG_COLOR_GROUPS = [
  { label: 'White & Grays', colors: ['#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#334155'] },
  { label: 'Darks', colors: ['#1e293b', '#0f172a', '#020617', '#000000', '#18181b', '#1c1917', '#0a0a0a', '#111827'] },
  { label: 'Pastels', colors: ['#ecfdf5', '#f0fdf4', '#eff6ff', '#dbeafe', '#f5f3ff', '#ede9fe', '#fdf2f8', '#fce7f3'] },
  { label: 'More Pastels', colors: ['#fffbeb', '#fef3c7', '#fff7ed', '#ffedd5', '#fef2f2', '#ffe4e6', '#f0fdfa', '#ccfbf1'] },
  { label: 'Vivid', colors: ['#0a9d42', '#059669', '#2563eb', '#1877F2', '#7c3aed', '#dc2626', '#ea580c', '#d946ef'] },
  { label: 'Soft Tones', colors: ['#d1fae5', '#a7f3d0', '#bfdbfe', '#c7d2fe', '#ddd6fe', '#fbcfe8', '#fecaca', '#fde68a'] },
];

/* ── Gradient presets ── */
const GRADIENT_PRESETS = [
  { label: 'Brand', value: 'linear-gradient(135deg, #0a9d42, #059669)' },
  { label: 'Ocean', value: 'linear-gradient(135deg, #0369a1, #0891b2)' },
  { label: 'Sunset', value: 'linear-gradient(135deg, #f97316, #ef4444)' },
  { label: 'Purple', value: 'linear-gradient(135deg, #7c3aed, #a855f7)' },
  { label: 'Rose', value: 'linear-gradient(135deg, #e11d48, #f472b6)' },
  { label: 'Gold', value: 'linear-gradient(135deg, #d97706, #fbbf24)' },
  { label: 'Slate', value: 'linear-gradient(135deg, #334155, #64748b)' },
  { label: 'Night', value: 'linear-gradient(135deg, #1e293b, #0f172a)' },
  { label: 'Emerald', value: 'linear-gradient(135deg, #065f46, #10b981)' },
  { label: 'Indigo', value: 'linear-gradient(135deg, #3730a3, #6366f1)' },
  { label: 'Sky', value: 'linear-gradient(135deg, #0284c7, #38bdf8)' },
  { label: 'Coral', value: 'linear-gradient(135deg, #dc2626, #fb923c)' },
  { label: 'Mint', value: 'linear-gradient(135deg, #059669, #2dd4bf)' },
  { label: 'Berry', value: 'linear-gradient(135deg, #9333ea, #ec4899)' },
  { label: 'Forest', value: 'linear-gradient(135deg, #14532d, #166534)' },
  { label: 'Ice', value: 'linear-gradient(135deg, #dbeafe, #e0e7ff)' },
  { label: 'Peach', value: 'linear-gradient(135deg, #fef3c7, #fecaca)' },
  { label: 'Lavender', value: 'linear-gradient(135deg, #ede9fe, #fce7f3)' },
];

/* ── Font family options ── */
const FONT_FAMILY_OPTIONS = [
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", Helvetica, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, Geneva, sans-serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
];
const DEFAULT_FONT_FAMILY = FONT_FAMILY_OPTIONS[0].value;

/* ── Prestyled template presets. Each `blocks()` returns a fresh array. ── */
export const DEFAULT_PRESETS = [
  {
    label: 'Modern',
    desc: 'Clean brand header with CTA',
    preview: 'linear-gradient(180deg, #0a9d42 30%, #fff 30%)',
    blocks: () => [
      { type: 'heading', content: 'Your Company', fontSize: 26, color: '#ffffff', bgColor: '#0a9d42', align: 'center', fontWeight: 'bold' },
      { type: 'spacer', height: 20 },
      { type: 'heading', content: 'Your Subject Here', fontSize: 22, color: '#1e293b', bgColor: 'transparent', align: 'center', fontWeight: 'bold' },
      { type: 'text', content: 'Hi {{name}},\n\nThank you for choosing us. We are excited to help you get started.\n\nHere is the information you need to begin.', fontSize: 15, color: '#475569', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Get Started', url: '#', bgColor: '#0a9d42', textColor: '#ffffff', align: 'center', borderRadius: 6 },
      { type: 'spacer', height: 16 },
      { type: 'divider', color: '#e5e7eb', thickness: 1 },
      { type: 'text', content: 'Your Company\nThis is an automated message.', fontSize: 12, color: '#94a3b8', bgColor: 'transparent', align: 'center' },
    ],
  },
  {
    label: 'Elegant',
    desc: 'Soft tones with serif feel',
    preview: 'linear-gradient(180deg, #f5f3ff 40%, #fff 40%)',
    blocks: () => [
      { type: 'spacer', height: 24 },
      { type: 'heading', content: 'Your Company', fontSize: 14, color: '#7c3aed', bgColor: 'transparent', align: 'center', fontWeight: 'bold' },
      { type: 'heading', content: 'Important Update', fontSize: 28, color: '#1e293b', bgColor: 'transparent', align: 'center', fontWeight: 'bold' },
      { type: 'divider', color: '#c4b5fd', thickness: 2 },
      { type: 'text', content: 'Dear {{name}},\n\nWe wanted to reach out with an important update. Please review the details below and take any necessary action.', fontSize: 15, color: '#475569', bgColor: 'transparent', align: 'center' },
      { type: 'button', label: 'View Details', url: '#', bgColor: '#7c3aed', textColor: '#ffffff', align: 'center', borderRadius: 4 },
      { type: 'spacer', height: 20 },
      { type: 'text', content: 'Questions? Reply to this email or contact support.', fontSize: 13, color: '#94a3b8', bgColor: 'transparent', align: 'center' },
    ],
  },
  {
    label: 'Bold',
    desc: 'Dark header, vibrant CTA',
    preview: 'linear-gradient(180deg, #1e293b 35%, #fff 35%)',
    blocks: () => [
      { type: 'heading', content: 'Your Company', fontSize: 20, color: '#ffffff', bgColor: '#1e293b', align: 'center', fontWeight: 'bold' },
      { type: 'heading', content: 'Your Headline', fontSize: 24, color: '#ffffff', bgColor: '#1e293b', align: 'center', fontWeight: 'bold' },
      { type: 'spacer', height: 20 },
      { type: 'text', content: 'Hi {{name}},\n\nHere is a summary of the latest changes and the next steps you need to take.', fontSize: 15, color: '#334155', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Take Action', url: '#', bgColor: '#ef4444', textColor: '#ffffff', align: 'center', borderRadius: 6 },
      { type: 'spacer', height: 12 },
      { type: 'divider', color: '#e2e8f0', thickness: 1 },
      { type: 'text', content: '© Your Company. All rights reserved.', fontSize: 11, color: '#94a3b8', bgColor: 'transparent', align: 'center' },
    ],
  },
  {
    label: 'Minimal',
    desc: 'Clean white, no header',
    preview: 'linear-gradient(180deg, #fff 100%, #fff 100%)',
    blocks: () => [
      { type: 'spacer', height: 32 },
      { type: 'heading', content: 'Hello, {{name}}', fontSize: 24, color: '#1e293b', bgColor: 'transparent', align: 'left', fontWeight: 'bold' },
      { type: 'text', content: 'Thank you for your recent submission. We have received it and our team is currently reviewing everything.\n\nYou will be notified once the review is complete.', fontSize: 15, color: '#475569', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Check Status', url: '#', bgColor: '#0a9d42', textColor: '#ffffff', align: 'left', borderRadius: 6 },
      { type: 'spacer', height: 24 },
      { type: 'text', content: 'Best regards,\nThe Team', fontSize: 14, color: '#64748b', bgColor: 'transparent', align: 'left' },
    ],
  },
  {
    label: 'Payment',
    desc: 'Invoice / payment reminder',
    preview: 'linear-gradient(180deg, #ecfdf5 30%, #fff 30%)',
    blocks: () => [
      { type: 'heading', content: 'Payment Reminder', fontSize: 24, color: '#065f46', bgColor: '#ecfdf5', align: 'center', fontWeight: 'bold' },
      { type: 'spacer', height: 16 },
      { type: 'text', content: 'Hi {{name}},\n\nThis is a friendly reminder that your payment of ${{amount}} is due on {{dueDate}}. Please ensure payment is made on time to avoid any interruption to your services.', fontSize: 15, color: '#475569', bgColor: 'transparent', align: 'left' },
      { type: 'text', content: 'Amount: ${{amount}}\nDue Date: {{dueDate}}\nReference: {{reference}}', fontSize: 14, color: '#1e293b', bgColor: '#f8fafc', align: 'left' },
      { type: 'button', label: 'Pay Now', url: '#', bgColor: '#0a9d42', textColor: '#ffffff', align: 'center', borderRadius: 6 },
      { type: 'divider', color: '#e5e7eb', thickness: 1 },
      { type: 'text', content: 'If you have already made this payment, please disregard this email.', fontSize: 12, color: '#94a3b8', bgColor: 'transparent', align: 'center' },
    ],
  },
  {
    label: 'Welcome',
    desc: 'Onboarding a new user',
    preview: 'linear-gradient(135deg, #dbeafe, #ede9fe)',
    blocks: () => [
      { type: 'heading', content: 'Welcome Aboard! 🎉', fontSize: 28, color: '#1e293b', bgColor: 'linear-gradient(135deg, #dbeafe, #ede9fe)', align: 'center', fontWeight: 'bold' },
      { type: 'spacer', height: 16 },
      { type: 'text', content: 'Hi {{name}},\n\nWelcome! We are thrilled to have you join us.\n\nHere is what happens next:', fontSize: 15, color: '#475569', bgColor: 'transparent', align: 'left' },
      { type: 'text', content: '1. Complete your profile\n2. Explore the dashboard\n3. Reach out if you need help', fontSize: 14, color: '#334155', bgColor: '#f8fafc', align: 'left' },
      { type: 'button', label: 'Complete Your Profile', url: '#', bgColor: '#2563eb', textColor: '#ffffff', align: 'center', borderRadius: 6 },
      { type: 'spacer', height: 16 },
      { type: 'text', content: 'Need help? Contact us at support@example.com', fontSize: 12, color: '#94a3b8', bgColor: 'transparent', align: 'center' },
    ],
  },
];

// Keyed to this app's real CampaignTemplate categories (see
// CAMPAIGN_TEMPLATE_CATEGORY_VALUES in the backend + CATEGORY_TONE in
// MarketingPage.jsx) rather than the component's original defaults.
const CATEGORY_COLORS = {
  operational: { bg: '#F3EEE3', color: '#3F3F3F', darkBg: 'rgba(148,144,138,0.2)', darkColor: '#DED0B3' },
  nurture:     { bg: '#EEF5EF', color: '#2F6F52', darkBg: 'rgba(63,143,95,0.15)', darkColor: '#3F8F5F' },
  campaign:    { bg: '#F5DED8', color: '#9C5A63', darkBg: 'rgba(185,110,121,0.18)', darkColor: '#E3B3A8' },
  recall:      { bg: '#FBEAEE', color: '#7A2E3B', darkBg: 'rgba(196,103,122,0.18)', darkColor: '#E3B3A8' },
};
const NEUTRAL_CAT_COLOR = CATEGORY_COLORS.operational;

let _blockId = 0;
const uid = () => `blk_${++_blockId}_${Date.now()}`;

function defaultBlock(type) {
  const id = uid();
  switch (type) {
    case 'header':
      return { id, type, title: 'Your Company', subtitle: 'Tagline', bgColor: '#0a9d42', textColor: '#ffffff', logoUrl: '', align: 'center', fontFamily: DEFAULT_FONT_FAMILY };
    case 'heading':
      return { id, type, content: 'Your Heading', fontSize: 28, color: '#1e293b', bgColor: 'transparent', align: 'center', fontWeight: 'bold', fontFamily: DEFAULT_FONT_FAMILY };
    case 'text':
      return { id, type, content: 'Enter your email content here. Use {{variableName}} for merge fields.', fontSize: 15, color: '#374151', bgColor: 'transparent', align: 'left', fontFamily: DEFAULT_FONT_FAMILY };
    case 'image':
      return { id, type, url: '', alt: 'Image', width: 100 };
    case 'button':
      return { id, type, label: 'Click Here', url: '#', bgColor: '#0a9d42', textColor: '#ffffff', align: 'center', borderRadius: 8, fontFamily: DEFAULT_FONT_FAMILY };
    case 'divider':
      return { id, type, color: '#e5e7eb', thickness: 1 };
    case 'spacer':
      return { id, type, height: 24 };
    case 'footer':
      return { id, type, content: '© Your Company. All rights reserved.', links: 'Privacy Policy | Terms of Service | Unsubscribe', bgColor: '#f8fafc', textColor: '#94a3b8', align: 'center', fontFamily: DEFAULT_FONT_FAMILY };
    default:
      return { id, type: 'text', content: '' };
  }
}

/* ═══════════════════════════════════════════════════════
   HTML GENERATION + PARSE (exported for external use)
   ═══════════════════════════════════════════════════════ */

const BUILDER_DATA_RE = /<!-- EMAIL_BUILDER_DATA:(.*?) -->/;

/** Read the block array back out of a body produced by this builder. */
export function parseBuilderBlocks(body) {
  try {
    const match = (body || '').match(BUILDER_DATA_RE);
    if (match) return JSON.parse(match[1]).blocks || [];
  } catch { /* fall through */ }
  return [];
}

/** Render an array of blocks to responsive, email-client-safe HTML. */
export function generateEmailHtml(blocks = []) {
  let html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;">';
  html += '<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px;">';
  html += '<table width="600" style="max-width:600px;background:#ffffff;border-radius:8px;" cellpadding="0" cellspacing="0">';
  blocks.forEach((b) => {
    html += '<tr><td>';
    switch (b.type) {
      case 'header': {
        const hdrBg = b.bgColor || '#0a9d42';
        const hdrBgStyle = hdrBg.includes('gradient') ? `background:${hdrBg};` : `background-color:${hdrBg};`;
        html += `<div style="text-align:${b.align || 'center'};padding:20px 24px;${hdrBgStyle}color:${b.textColor || '#fff'};font-family:${b.fontFamily || DEFAULT_FONT_FAMILY};">`;
        if (b.logoUrl) html += `<img src="${b.logoUrl}" alt="Logo" style="max-height:40px;margin-bottom:8px;" />`;
        html += `<div style="font-size:20px;font-weight:700;">${b.title || 'Company Name'}</div>`;
        if (b.subtitle) html += `<div style="font-size:13px;opacity:0.75;margin-top:2px;">${b.subtitle}</div>`;
        html += '</div>';
        break;
      }
      case 'heading': {
        const hbg = b.bgColor && b.bgColor !== 'transparent' ? (b.bgColor.includes('gradient') ? `background:${b.bgColor};` : `background-color:${b.bgColor};`) : '';
        html += `<div style="text-align:${b.align || 'center'};padding:16px 24px;${hbg}"><span style="font-size:${b.fontSize || 28}px;font-weight:${b.fontWeight || 'bold'};color:${b.color || '#1e293b'};font-family:${b.fontFamily || DEFAULT_FONT_FAMILY};">${b.content || ''}</span></div>`;
        break;
      }
      case 'text': {
        const tbg = b.bgColor && b.bgColor !== 'transparent' ? (b.bgColor.includes('gradient') ? `background:${b.bgColor};` : `background-color:${b.bgColor};`) : '';
        html += `<div style="text-align:${b.align || 'left'};padding:8px 24px;font-size:${b.fontSize || 15}px;color:${b.color || '#374151'};line-height:1.6;font-family:${b.fontFamily || DEFAULT_FONT_FAMILY};${tbg}">${b.content || ''}</div>`;
        break;
      }
      case 'image':
        if (b.url) html += `<div style="text-align:center;padding:12px 0;"><img src="${b.url}" alt="${b.alt || ''}" style="max-width:${b.width || 100}%;border-radius:8px;" /></div>`;
        break;
      case 'button':
        html += `<div style="text-align:${b.align || 'center'};padding:16px 24px;"><a href="${b.url || '#'}" style="display:inline-block;padding:12px 32px;background-color:${b.bgColor || '#0a9d42'};color:${b.textColor || '#fff'};border-radius:${b.borderRadius || 8}px;font-weight:600;font-size:14px;font-family:${b.fontFamily || DEFAULT_FONT_FAMILY};text-decoration:none;">${b.label || 'Button'}</a></div>`;
        break;
      case 'divider':
        html += `<div style="padding:8px 24px;"><hr style="border:none;border-top:${b.thickness || 1}px solid ${b.color || '#e5e7eb'};margin:0;" /></div>`;
        break;
      case 'spacer':
        html += `<div style="height:${b.height || 24}px;"></div>`;
        break;
      case 'footer': {
        const fBgStyle = (b.bgColor || '#f8fafc').includes('gradient') ? `background:${b.bgColor};` : `background-color:${b.bgColor || '#f8fafc'};`;
        html += `<div style="text-align:${b.align || 'center'};padding:16px 24px;border-top:1px solid #e5e7eb;font-family:${b.fontFamily || DEFAULT_FONT_FAMILY};${fBgStyle}">`;
        html += `<div style="font-size:12px;color:${b.textColor || '#94a3b8'};line-height:1.6;">${b.content || ''}</div>`;
        if (b.links) html += `<div style="font-size:11px;color:${b.textColor || '#94a3b8'};margin-top:4px;opacity:0.8;">${b.links}</div>`;
        html += '</div>';
        break;
      }
      default:
        break;
    }
    html += '</td></tr>';
  });
  html += '</table></td></tr></table></body></html>';
  html += `<!-- EMAIL_BUILDER_DATA:${JSON.stringify({ v: 1, blocks })} -->`;
  return html;
}

/* ═══════════════════════════════════════════════════════
   BLOCK PREVIEW (rendered in the canvas)
   ═══════════════════════════════════════════════════════ */

function BlockPreview({ block, dark }) {
  switch (block.type) {
    case 'header': {
      const bg = block.bgColor || '#0a9d42';
      const style = { textAlign: block.align || 'center', padding: '20px 24px', color: block.textColor || '#ffffff', fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY };
      if (bg.includes('gradient')) style.background = bg; else style.backgroundColor = bg;
      return (
        <div style={style}>
          {block.logoUrl && <img src={block.logoUrl} alt="Logo" style={{ maxHeight: 40, marginBottom: 8, display: 'inline-block' }} />}
          <div style={{ fontSize: 20, fontWeight: 700 }}>{block.title || 'Company Name'}</div>
          {block.subtitle && <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{block.subtitle}</div>}
        </div>
      );
    }
    case 'heading': {
      const hBg = block.bgColor && block.bgColor !== 'transparent' ? block.bgColor : undefined;
      const hStyle = { textAlign: block.align || 'center', padding: '8px 16px' };
      if (hBg) { if (hBg.includes('gradient')) hStyle.background = hBg; else hStyle.backgroundColor = hBg; }
      return (
        <div style={hStyle}>
          <span style={{ fontSize: block.fontSize || 28, fontWeight: block.fontWeight || 'bold', color: block.color || '#1e293b', fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY }}>
            {block.content || 'Heading'}
          </span>
        </div>
      );
    }
    case 'text': {
      const tBg = block.bgColor && block.bgColor !== 'transparent' ? block.bgColor : undefined;
      const tStyle = { textAlign: block.align || 'left', padding: '8px 16px', fontSize: block.fontSize || 15, color: block.color || '#374151', lineHeight: 1.6, fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY };
      if (tBg) { if (tBg.includes('gradient')) tStyle.background = tBg; else tStyle.backgroundColor = tBg; }
      return (
        <div style={tStyle}>
          {block.content || 'Text content...'}
        </div>
      );
    }
    case 'image':
      return block.url ? (
        <div style={{ textAlign: 'center', padding: '8px 0' }}>
          <img src={block.url} alt={block.alt || 'Image'} style={{ maxWidth: `${block.width || 100}%`, borderRadius: 8 }} />
        </div>
      ) : (
        <div className={cn('flex items-center justify-center py-10 rounded-xl border-2 border-dashed mx-4',
          dark ? 'border-white/10 text-white/25' : 'border-gray-200 text-gray-300')}>
          <Image className="w-8 h-8 mr-2" /> Image placeholder
        </div>
      );
    case 'button':
      return (
        <div style={{ textAlign: block.align || 'center', padding: '12px 16px' }}>
          <span style={{
            display: 'inline-block', padding: '12px 32px',
            backgroundColor: block.bgColor || '#0a9d42', color: block.textColor || '#fff',
            borderRadius: block.borderRadius || 8, fontWeight: 600, fontSize: 14,
            fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY,
          }}>
            {block.label || 'Button'}
          </span>
        </div>
      );
    case 'divider':
      return <hr style={{ border: 'none', borderTop: `${block.thickness || 1}px solid ${block.color || '#e5e7eb'}`, margin: '8px 16px' }} />;
    case 'spacer':
      return <div style={{ height: block.height || 24 }} />;
    case 'footer': {
      const fBg = block.bgColor || '#f8fafc';
      const fStyle = { textAlign: block.align || 'center', padding: '16px 24px', borderTop: '1px solid #e5e7eb', fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY };
      if (fBg.includes('gradient')) fStyle.background = fBg; else fStyle.backgroundColor = fBg;
      return (
        <div style={fStyle}>
          <div style={{ fontSize: 12, color: block.textColor || '#94a3b8', lineHeight: 1.6 }}>
            {block.content || '© 2026 Company Name'}
          </div>
          {block.links && (
            <div style={{ fontSize: 11, color: block.textColor || '#94a3b8', marginTop: 4, opacity: 0.8 }}>
              {block.links}
            </div>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

/* ═══════════════════════════════════════════════════════
   RICH TEXT INLINE EDITOR (contentEditable + floating toolbar)
   ═══════════════════════════════════════════════════════ */

function FloatingToolbar({ show, pos, onFormat, dark }) {
  if (!show) return null;
  const btn = (cmd, Icon, label) => (
    <button
      key={cmd}
      title={label}
      onMouseDown={(e) => { e.preventDefault(); onFormat(cmd); }}
      className={cn(
        'w-7 h-7 flex items-center justify-center rounded transition-colors border-none cursor-pointer',
        dark ? 'text-gray-300 hover:text-white hover:bg-white/15' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100',
      )}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className={cn(
        'absolute z-50 flex items-center gap-0.5 px-1 py-0.5 rounded-lg shadow-xl border',
        dark ? 'bg-[#1a1a2e] border-white/10' : 'bg-white border-gray-200',
      )}
      style={{ top: pos.top, left: pos.left }}
    >
      {btn('bold', Bold, 'Bold')}
      {btn('italic', Italic, 'Italic')}
      {btn('underline', Underline, 'Underline')}
      {btn('strikeThrough', Strikethrough, 'Strikethrough')}
      <div className={cn('w-px h-4 mx-0.5', dark ? 'bg-white/10' : 'bg-gray-200')} />
      {btn('createLink', Link2, 'Insert Link')}
    </motion.div>
  );
}

function RichTextBlock({ block, onChange, dark }) {
  const ref = useRef(null);
  const [showToolbar, setShowToolbar] = useState(false);
  const [toolbarPos, setToolbarPos] = useState({ top: 0, left: 0 });

  // Sync content from prop into contentEditable only on mount or block id change
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== (block.content || '')) {
      ref.current.innerHTML = (block.content || '').replace(/\n/g, '<br>');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id]);

  const handleSelect = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !ref.current?.contains(sel.anchorNode)) {
      setShowToolbar(false);
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const parentRect = ref.current.closest('.rich-text-wrapper')?.getBoundingClientRect() || ref.current.getBoundingClientRect();
    setToolbarPos({
      top: rect.top - parentRect.top - 38,
      left: Math.max(0, rect.left - parentRect.left + rect.width / 2 - 90),
    });
    setShowToolbar(true);
  };

  const handleFormat = (cmd) => {
    if (cmd === 'createLink') {
      const url = prompt('Enter URL:');
      if (url) document.execCommand('createLink', false, url);
    } else {
      document.execCommand(cmd, false, null);
    }
    if (ref.current) {
      onChange({ ...block, content: ref.current.innerHTML });
    }
  };

  const handleInput = () => {
    if (ref.current) {
      onChange({ ...block, content: ref.current.innerHTML });
    }
  };

  const handleBlur = () => {
    // Delay to allow toolbar click to fire first
    setTimeout(() => setShowToolbar(false), 200);
  };

  const tBg = block.bgColor && block.bgColor !== 'transparent' ? block.bgColor : undefined;
  const style = {
    textAlign: block.align || 'left',
    padding: '8px 16px',
    fontSize: block.fontSize || 15,
    color: block.color || '#374151',
    fontFamily: block.fontFamily || DEFAULT_FONT_FAMILY,
    lineHeight: 1.6,
    outline: 'none',
    minHeight: '1.6em',
  };
  if (tBg) { if (tBg.includes('gradient')) style.background = tBg; else style.backgroundColor = tBg; }

  return (
    <div className="relative rich-text-wrapper">
      <AnimatePresence>
        <FloatingToolbar show={showToolbar} pos={toolbarPos} onFormat={handleFormat} dark={dark} />
      </AnimatePresence>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onSelect={handleSelect}
        onInput={handleInput}
        onBlur={handleBlur}
        style={style}
        className="cursor-text"
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   SORTABLE BLOCK (drag handle)
   ═══════════════════════════════════════════════════════ */

function SortableBlock({ block, isSelected, onSelect, onDelete, onMoveUp, onMoveDown, onBlockChange, isFirst, isLast, dark }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onSelect(block.id)}
      className={cn(
        'group relative border transition-all cursor-pointer mb-1',
        isSelected
          ? dark ? 'border-rosegold-500/50 bg-rosegold-500/[0.04] ring-1 ring-rosegold-500/20' : 'border-rosegold-500 bg-rosegold-50/40 ring-1 ring-rosegold-300/40'
          : dark ? 'border-white/[0.06] hover:border-white/15' : 'border-gray-200/60 hover:border-gray-300',
      )}
    >
      {/* Drag handle + controls */}
      <div className={cn(
        'absolute -left-0 top-0 bottom-0 w-8 flex flex-col items-center justify-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity',
        isSelected && 'opacity-100',
      )}>
        <button {...attributes} {...listeners} className={cn('p-0.5 rounded cursor-grab active:cursor-grabbing', dark ? 'text-white/30 hover:text-white/60' : 'text-gray-300 hover:text-gray-500')}>
          <GripVertical className="w-4 h-4" />
        </button>
        {!isFirst && (
          <button onClick={(e) => { e.stopPropagation(); onMoveUp(block.id); }} className={cn('p-0.5 rounded', dark ? 'text-white/25 hover:text-white/50' : 'text-gray-300 hover:text-gray-500')}>
            <ChevronUp className="w-3 h-3" />
          </button>
        )}
        {!isLast && (
          <button onClick={(e) => { e.stopPropagation(); onMoveDown(block.id); }} className={cn('p-0.5 rounded', dark ? 'text-white/25 hover:text-white/50' : 'text-gray-300 hover:text-gray-500')}>
            <ChevronDown className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Delete button */}
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(block.id); }}
        className={cn(
          'absolute -right-2 -top-2 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 border-none cursor-pointer',
          dark ? 'bg-red-500/80 text-white hover:bg-red-500' : 'bg-red-500 text-white hover:bg-red-600',
        )}
      >
        <X className="w-3 h-3" />
      </button>

      {/* Block content */}
      <div className="ml-6">
        {block.type === 'text' && isSelected && onBlockChange ? (
          <RichTextBlock block={block} onChange={onBlockChange} dark={dark} />
        ) : (
          <BlockPreview block={block} dark={dark} />
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   PROPERTIES PANEL (right sidebar in builder)
   ═══════════════════════════════════════════════════════ */

function AlignButtons({ value, onChangeVal, dark }) {
  return (
    <div className="flex gap-1">
      {[{ val: 'left', Icon: AlignLeft }, { val: 'center', Icon: AlignCenter }, { val: 'right', Icon: AlignRight }].map(({ val, Icon }) => (
        <button
          key={val}
          onClick={() => onChangeVal(val)}
          className={cn('w-8 h-8 rounded-lg flex items-center justify-center transition-colors border-none cursor-pointer',
            value === val
              ? dark ? 'bg-rosegold-500/20 text-rosegold-500' : 'bg-rosegold-100 text-rosegold-600'
              : dark ? 'bg-white/[0.04] text-white/30 hover:text-white/50' : 'bg-gray-50 text-gray-400 hover:text-gray-600'
          )}
        >
          <Icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  );
}

function PropertiesPanel({ block, onChange, dark }) {
  if (!block) {
    return (
      <div className={cn('flex flex-col items-center justify-center h-full text-center px-6',
        dark ? 'text-white/25' : 'text-gray-400')}>
        <div className={cn('w-14 h-14 rounded-2xl flex items-center justify-center mb-4',
          dark ? 'bg-white/[0.04]' : 'bg-gray-50')}>
          <MousePointer className={cn('w-6 h-6', dark ? 'text-white/15' : 'text-gray-300')} />
        </div>
        <p className={cn('text-[14px] font-semibold', dark ? 'text-white/40' : 'text-gray-600')}>Select a block</p>
        <p className={cn('text-[12px] mt-1.5 leading-relaxed', dark ? 'text-white/20' : 'text-gray-400')}>Click a block on the canvas to edit its properties</p>
      </div>
    );
  }

  const update = (key, val) => onChange({ ...block, [key]: val });

  const inputCls = cn('w-full px-3 py-2 rounded-lg border text-[13px] outline-none transition-colors',
    dark ? 'border-white/10 bg-white/[0.04] text-white focus:border-rosegold-500/50' : 'border-gray-200 bg-white text-gray-800 focus:border-rosegold-500');

  const labelCls = cn('block text-[11px] font-semibold mb-1 uppercase tracking-wider', dark ? 'text-white/40' : 'text-gray-400');

  return (
    <div className="space-y-4 p-1">
      <div className={cn('text-[12px] font-bold uppercase tracking-wider pb-2 border-b',
        dark ? 'text-white/50 border-white/[0.06]' : 'text-gray-500 border-gray-100')}>
        {block.type} properties
      </div>

      {/* Header block */}
      {block.type === 'header' && (
        <>
          <div>
            <label className={labelCls}>Title</label>
            <input value={block.title || ''} onChange={(e) => update('title', e.target.value)} placeholder="Company Name" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Subtitle</label>
            <input value={block.subtitle || ''} onChange={(e) => update('subtitle', e.target.value)} placeholder="Tagline or department" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Logo URL</label>
            <input value={block.logoUrl || ''} onChange={(e) => update('logoUrl', e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Font</label>
            <select value={block.fontFamily || DEFAULT_FONT_FAMILY} onChange={(e) => update('fontFamily', e.target.value)} className={inputCls}>
              {FONT_FAMILY_OPTIONS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>BG Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.bgColor || '#0a9d42'} onChange={(e) => update('bgColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.bgColor || '#0a9d42'} onChange={(e) => update('bgColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Text Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.textColor || '#ffffff'} onChange={(e) => update('textColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.textColor || '#ffffff'} onChange={(e) => update('textColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>BG Presets</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {['#0a9d42', '#1e293b', '#0f172a', '#1877F2', '#7c3aed', '#dc2626', '#000000', '#ffffff'].map((c) => (
                <button key={c} onClick={() => update('bgColor', c)}
                  className={cn('w-[22px] h-[22px] rounded-[5px] border cursor-pointer transition-transform hover:scale-110',
                    block.bgColor === c ? 'ring-2 ring-rosegold-500 ring-offset-1' : '',
                    c === '#ffffff' ? 'border-gray-300' : dark ? 'border-white/8' : 'border-gray-200/70')}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {GRADIENT_PRESETS.slice(0, 9).map((g) => (
                <button key={g.label} onClick={() => update('bgColor', g.value)}
                  className={cn('h-6 rounded-md border cursor-pointer transition-all hover:scale-105',
                    block.bgColor === g.value ? 'ring-2 ring-rosegold-500 ring-offset-1' : '',
                    dark ? 'border-white/8' : 'border-gray-200/70')}
                  style={{ background: g.value }}
                  title={g.label}
                />
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Alignment</label>
            <AlignButtons value={block.align || 'center'} onChangeVal={(v) => update('align', v)} dark={dark} />
          </div>
        </>
      )}

      {/* Content-based fields */}
      {(block.type === 'heading' || block.type === 'text') && (
        <>
          <div>
            <label className={labelCls}>Content</label>
            {block.type === 'heading' ? (
              <input value={block.content || ''} onChange={(e) => update('content', e.target.value)} className={inputCls} />
            ) : (
              <textarea value={block.content || ''} onChange={(e) => update('content', e.target.value)} rows={4} className={cn(inputCls, 'resize-none')} />
            )}
          </div>
          <div>
            <label className={labelCls}>Font</label>
            <select value={block.fontFamily || DEFAULT_FONT_FAMILY} onChange={(e) => update('fontFamily', e.target.value)} className={inputCls}>
              {FONT_FAMILY_OPTIONS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Font Size</label>
              <input type="number" value={block.fontSize || 15} onChange={(e) => update('fontSize', +e.target.value)} className={inputCls} min={10} max={72} />
            </div>
            <div>
              <label className={labelCls}>Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.color || '#374151'} onChange={(e) => update('color', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.color || '#374151'} onChange={(e) => update('color', e.target.value)} className={cn(inputCls, 'flex-1')} />
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>Alignment</label>
            <AlignButtons value={block.align || 'left'} onChangeVal={(v) => update('align', v)} dark={dark} />
          </div>
          {/* ── Text color presets (grouped) ── */}
          <div>
            <label className={labelCls}>Font Color Presets</label>
            <div className="space-y-2">
              {FONT_COLOR_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className={cn('text-[9px] font-semibold uppercase tracking-wider mb-1', dark ? 'text-white/20' : 'text-gray-300')}>{group.label}</p>
                  <div className="flex flex-wrap gap-1">
                    {group.colors.map((c) => (
                      <button key={c} onClick={() => update('color', c)}
                        className={cn('w-[22px] h-[22px] rounded-[5px] border cursor-pointer transition-transform hover:scale-110',
                          block.color === c ? 'ring-2 ring-rosegold-500 ring-offset-1' : '',
                          c === '#ffffff' ? 'border-gray-300' : dark ? 'border-white/8' : 'border-gray-200/70')}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Background color presets (grouped) ── */}
          <div>
            <label className={labelCls}>Background</label>
            <div className="flex items-center gap-2 mb-2.5">
              <input type="color" value={block.bgColor && block.bgColor !== 'transparent' && !block.bgColor.includes('gradient') ? block.bgColor : '#ffffff'} onChange={(e) => update('bgColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
              <input value={block.bgColor || 'transparent'} onChange={(e) => update('bgColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              {block.bgColor && block.bgColor !== 'transparent' && (
                <button onClick={() => update('bgColor', 'transparent')}
                  className={cn('px-2 py-1 rounded-md text-[9px] font-semibold border-none cursor-pointer shrink-0',
                    dark ? 'bg-white/[0.06] text-white/40 hover:bg-white/10' : 'bg-gray-100 text-gray-500 hover:bg-gray-200')}>
                  Clear
                </button>
              )}
            </div>
            {/* Solid color groups */}
            <div className="space-y-2">
              {BG_COLOR_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className={cn('text-[9px] font-semibold uppercase tracking-wider mb-1', dark ? 'text-white/20' : 'text-gray-300')}>{group.label}</p>
                  <div className="flex flex-wrap gap-1">
                    {group.colors.map((c) => (
                      <button key={c} onClick={() => update('bgColor', c)}
                        className={cn('w-[22px] h-[22px] rounded-[5px] border cursor-pointer transition-transform hover:scale-110',
                          block.bgColor === c ? 'ring-2 ring-rosegold-500 ring-offset-1' : '',
                          c === '#ffffff' ? 'border-gray-300' : dark ? 'border-white/8' : 'border-gray-200/70')}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {/* Gradient presets */}
            <div className="mt-3">
              <p className={cn('text-[9px] font-semibold uppercase tracking-wider mb-1.5', dark ? 'text-white/20' : 'text-gray-300')}>Gradients</p>
              <div className="grid grid-cols-3 gap-1.5">
                {GRADIENT_PRESETS.map((g) => (
                  <button key={g.label} onClick={() => update('bgColor', g.value)}
                    className={cn('h-7 rounded-lg border cursor-pointer transition-all hover:scale-105',
                      block.bgColor === g.value ? 'ring-2 ring-rosegold-500 ring-offset-1' : '',
                      dark ? 'border-white/8' : 'border-gray-200/70')}
                    style={{ background: g.value }}
                    title={g.label}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {block.type === 'image' && (
        <>
          <div>
            <label className={labelCls}>Image URL</label>
            <input value={block.url || ''} onChange={(e) => update('url', e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Alt Text</label>
            <input value={block.alt || ''} onChange={(e) => update('alt', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Width %</label>
            <input type="range" value={block.width || 100} onChange={(e) => update('width', +e.target.value)} min={20} max={100} className="w-full" />
            <span className={cn('text-[11px]', dark ? 'text-white/30' : 'text-gray-400')}>{block.width || 100}%</span>
          </div>
        </>
      )}

      {block.type === 'button' && (
        <>
          <div>
            <label className={labelCls}>Label</label>
            <input value={block.label || ''} onChange={(e) => update('label', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Link URL</label>
            <input value={block.url || ''} onChange={(e) => update('url', e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Font</label>
            <select value={block.fontFamily || DEFAULT_FONT_FAMILY} onChange={(e) => update('fontFamily', e.target.value)} className={inputCls}>
              {FONT_FAMILY_OPTIONS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>BG Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.bgColor || '#0a9d42'} onChange={(e) => update('bgColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.bgColor || '#0a9d42'} onChange={(e) => update('bgColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Text Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.textColor || '#ffffff'} onChange={(e) => update('textColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.textColor || '#ffffff'} onChange={(e) => update('textColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>Button Shape</label>
            <div className="grid grid-cols-4 gap-2 mt-1">
              {[
                { value: 0,  label: 'Sharp' },
                { value: 6,  label: 'Soft' },
                { value: 16, label: 'Round' },
                { value: 50, label: 'Pill' },
              ].map((shape) => {
                const isActive = (block.borderRadius || 8) === shape.value;
                return (
                  <button
                    key={shape.value}
                    onClick={() => update('borderRadius', shape.value)}
                    className={cn(
                      'flex flex-col items-center gap-1.5 py-2 rounded-lg border cursor-pointer transition-all',
                      isActive
                        ? dark ? 'border-rosegold-500/50 bg-rosegold-500/10' : 'border-rosegold-500 bg-rosegold-50'
                        : dark ? 'border-white/[0.06] bg-white/[0.02] hover:border-white/15' : 'border-gray-200 bg-white hover:border-gray-300',
                    )}
                  >
                    <div
                      className={cn('w-[42px] h-[18px]', isActive ? 'bg-rosegold-500' : dark ? 'bg-white/20' : 'bg-gray-400')}
                      style={{ borderRadius: shape.value }}
                    />
                    <span className={cn('text-[9px] font-semibold',
                      isActive ? dark ? 'text-rosegold-500' : 'text-rosegold-600' : dark ? 'text-white/30' : 'text-gray-400')}>
                      {shape.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={labelCls}>Alignment</label>
            <AlignButtons value={block.align || 'center'} onChangeVal={(v) => update('align', v)} dark={dark} />
          </div>
        </>
      )}

      {block.type === 'divider' && (
        <>
          <div>
            <label className={labelCls}>Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={block.color || '#e5e7eb'} onChange={(e) => update('color', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
              <input value={block.color || '#e5e7eb'} onChange={(e) => update('color', e.target.value)} className={cn(inputCls, 'flex-1')} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Thickness</label>
            <input type="number" value={block.thickness || 1} onChange={(e) => update('thickness', +e.target.value)} min={1} max={8} className={inputCls} />
          </div>
        </>
      )}

      {block.type === 'spacer' && (
        <div>
          <label className={labelCls}>Height (px)</label>
          <input type="range" value={block.height || 24} onChange={(e) => update('height', +e.target.value)} min={8} max={120} className="w-full" />
          <span className={cn('text-[11px]', dark ? 'text-white/30' : 'text-gray-400')}>{block.height || 24}px</span>
        </div>
      )}

      {/* Footer block */}
      {block.type === 'footer' && (
        <>
          <div>
            <label className={labelCls}>Copyright Text</label>
            <textarea value={block.content || ''} onChange={(e) => update('content', e.target.value)} rows={2} className={cn(inputCls, 'resize-none text-[12px]')} placeholder="© 2026 Company Name" />
          </div>
          <div>
            <label className={labelCls}>Footer Links</label>
            <input value={block.links || ''} onChange={(e) => update('links', e.target.value)} placeholder="Privacy | Terms | Unsubscribe" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Font</label>
            <select value={block.fontFamily || DEFAULT_FONT_FAMILY} onChange={(e) => update('fontFamily', e.target.value)} className={inputCls}>
              {FONT_FAMILY_OPTIONS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>BG Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.bgColor || '#f8fafc'} onChange={(e) => update('bgColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.bgColor || '#f8fafc'} onChange={(e) => update('bgColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Text Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={block.textColor || '#94a3b8'} onChange={(e) => update('textColor', e.target.value)} className="w-8 h-8 rounded border-0 cursor-pointer" />
                <input value={block.textColor || '#94a3b8'} onChange={(e) => update('textColor', e.target.value)} className={cn(inputCls, 'flex-1 text-[11px]')} />
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>Alignment</label>
            <AlignButtons value={block.align || 'center'} onChangeVal={(v) => update('align', v)} dark={dark} />
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   EMAIL TEMPLATE BUILDER (full-screen editor) — default export
   ═══════════════════════════════════════════════════════ */

export default function EmailTemplateBuilder({
  open,
  onClose,
  onSave,
  initialData,
  dark = false,
  categories = DEFAULT_CATEGORIES,
  presets = DEFAULT_PRESETS,
  onError,
}) {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(categories[0]?.value || 'campaign');
  const [variables, setVariables] = useState('');
  const [active, setActive] = useState(true);
  const [blocks, setBlocks] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const fallbackCategory = categories[0]?.value || 'campaign';

  useEffect(() => {
    if (open && initialData) {
      setName(initialData.name || '');
      setSubject(initialData.subject || '');
      setCategory(initialData.category || fallbackCategory);
      setVariables(Array.isArray(initialData.variables) ? initialData.variables.join(', ') : '');
      setActive(initialData.active !== false);
      setBlocks(parseBuilderBlocks(initialData.body));
    } else if (open) {
      setName(''); setSubject(''); setCategory(fallbackCategory); setVariables(''); setActive(true); setBlocks([]);
    }
    setSelectedId(null);
    setPreviewMode(false);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialData]);

  // Auto-dismiss the error banner
  useEffect(() => {
    if (!error) return undefined;
    const id = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(id);
  }, [error]);

  const raise = (msg) => { setError(msg); onError?.(msg); };

  const addBlock = (type) => {
    const b = defaultBlock(type);
    setBlocks((prev) => [...prev, b]);
    setSelectedId(b.id);
  };

  const loadPreset = (preset) => {
    const newBlocks = preset.blocks().map((b) => ({ ...b, id: uid() }));
    setBlocks(newBlocks);
    setSelectedId(null);
  };

  const updateBlock = (updated) => {
    setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const deleteBlock = (id) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const moveUp = (id) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx <= 0) return prev;
      return arrayMove(prev, idx, idx - 1);
    });
  };

  const moveDown = (id) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx < 0 || idx >= prev.length - 1) return prev;
      return arrayMove(prev, idx, idx + 1);
    });
  };

  const handleDragEnd = (event) => {
    const { active: a, over } = event;
    if (a.id !== over?.id) {
      setBlocks((prev) => {
        const oldIdx = prev.findIndex((b) => b.id === a.id);
        const newIdx = prev.findIndex((b) => b.id === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !subject.trim()) {
      raise('Name and subject are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        subject: subject.trim(),
        body: generateEmailHtml(blocks),
        category,
        active,
        variables: variables ? variables.split(',').map((v) => v.trim()).filter(Boolean) : [],
      };
      await onSave?.(payload);
    } catch (err) {
      raise(err?.response?.data?.message || err?.message || 'Failed to save template');
    }
    setSaving(false);
  };

  const selectedBlock = blocks.find((b) => b.id === selectedId) || null;

  const inputCls = cn('w-full px-3 py-2 rounded-lg border text-[13px] outline-none transition-colors',
    dark ? 'border-white/10 bg-white/[0.04] text-white focus:border-rosegold-500/50' : 'border-gray-200 bg-white text-gray-800 focus:border-rosegold-500');

  if (!open) return null;

  const catColor = CATEGORY_COLORS[category] || NEUTRAL_CAT_COLOR;
  const categoryLabel = categories.find((o) => o.value === category)?.label || category;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex flex-col"
        style={{ background: dark ? '#0a0f0c' : '#f3f6f8' }}
      >
        {/* ── Top bar — rosegold gradient with margin ── */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl mx-3 mt-3 mb-3"
          style={{ background: dark ? 'linear-gradient(135deg, #4A2A2F, #6B3B42)' : 'linear-gradient(135deg, #9C5A63, #C98A79)' }}>
          {/* Left: close + icon + name */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button onClick={onClose} className="w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition border-none cursor-pointer bg-transparent shrink-0">
              <X className="w-5 h-5" />
            </button>
            <div className="h-8 w-px bg-white/20 shrink-0" />
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4 text-white" />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Template Name"
                className="text-[15px] font-bold bg-transparent border-none outline-none w-full text-white placeholder:text-white/30 max-w-xs" />
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject line..."
                className="text-[12px] bg-transparent border-none outline-none w-full text-white/60 placeholder:text-white/25" />
            </div>
          </div>

          {/* Right: category + actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Category pill switcher */}
            <div className="flex items-center rounded-lg p-0.5 gap-0.5" style={{ background: 'rgba(0,0,0,0.15)' }}>
              {categories.map((o) => {
                const isActive = category === o.value;
                return (
                  <button key={o.value} onClick={() => setCategory(o.value)}
                    className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-all border-none cursor-pointer"
                    style={isActive ? { background: 'rgba(255,255,255,0.95)', color: '#9C5A63' } : { color: 'rgba(255,255,255,0.5)', background: 'transparent' }}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>

            <div className="h-8 w-px bg-white/20" />

            <button
              onClick={() => { setPreviewMode(!previewMode); setPreviewDevice('desktop'); }}
              className={cn('px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all flex items-center gap-1.5 border-none cursor-pointer',
                previewMode
                  ? 'bg-white text-rosegold-700 shadow-lg'
                  : 'text-white/60 hover:text-white hover:bg-white/10 bg-transparent')}
            >
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !name.trim() || !subject.trim()}
              className={cn(
                'px-5 py-2 rounded-xl text-[12px] font-semibold text-rosegold-700 bg-white flex items-center gap-1.5 transition-all border-none cursor-pointer hover:bg-rosegold-50 shadow-lg shadow-black/10',
                (saving || !name.trim() || !subject.trim()) && 'opacity-50 cursor-not-allowed',
              )}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="shrink-0 mx-3 -mt-1 mb-2 px-4 py-2 rounded-xl text-[12px] font-semibold flex items-center justify-between gap-3"
              style={{ background: 'rgba(220,38,38,0.12)', color: '#dc2626', border: '1px solid rgba(220,38,38,0.25)' }}
            >
              <span>{error}</span>
              <button onClick={() => setError('')} className="border-none bg-transparent cursor-pointer text-red-500 hover:text-red-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main content ── */}
        {previewMode ? (
          /* Preview mode with device switcher */
          <div className="flex-1 overflow-auto flex flex-col items-center py-6 mx-3 mb-3 rounded-2xl"
            style={{ background: dark ? '#0d1610' : '#e8ecf0' }}>
            {/* Device width switcher */}
            <div className={cn('flex items-center gap-1 mb-4 rounded-xl shadow-sm border p-1',
              dark ? 'bg-[#1a2420] border-white/10' : 'bg-white border-gray-200')}>
              <button onClick={() => setPreviewDevice('desktop')}
                className={cn('flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12px] font-semibold transition-all border-none cursor-pointer',
                  previewDevice === 'desktop'
                    ? dark ? 'bg-white text-gray-900 shadow-sm' : 'bg-gray-900 text-white shadow-sm'
                    : dark ? 'text-white/40 hover:text-white/60 bg-transparent' : 'text-gray-400 hover:text-gray-600 bg-transparent')}>
                Desktop
              </button>
              <button onClick={() => setPreviewDevice('mobile')}
                className={cn('flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12px] font-semibold transition-all border-none cursor-pointer',
                  previewDevice === 'mobile'
                    ? dark ? 'bg-white text-gray-900 shadow-sm' : 'bg-gray-900 text-white shadow-sm'
                    : dark ? 'text-white/40 hover:text-white/60 bg-transparent' : 'text-gray-400 hover:text-gray-600 bg-transparent')}>
                Mobile
              </button>
            </div>

            {/* Device frame */}
            <div className="transition-all duration-300 w-full" style={{ maxWidth: previewDevice === 'mobile' ? 415 : 640 }}>
              <div className="flex items-center justify-between mb-3 px-1">
                <p className={cn('text-[12px] font-semibold', dark ? 'text-white/30' : 'text-gray-400')}>
                  Email Preview ({previewDevice === 'mobile' ? '375px' : '600px'})
                </p>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded capitalize"
                  style={{ backgroundColor: dark ? catColor.darkBg : catColor.bg, color: dark ? catColor.darkColor : catColor.color }}>
                  {categoryLabel}
                </span>
              </div>

              {/* Browser chrome bar */}
              <div className={cn('rounded-t-2xl border border-b-0 px-4 py-2.5 flex items-center gap-2',
                dark ? 'bg-[#1a2420] border-white/10' : 'bg-gray-100 border-gray-200')}>
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                </div>
                <div className={cn('flex-1 rounded-md px-3 py-1 text-[11px] text-center truncate border',
                  dark ? 'bg-white/[0.06] border-white/[0.06] text-white/30' : 'bg-white border-gray-200 text-gray-400')}>
                  {subject || 'Email Preview'}
                </div>
              </div>

              <div className={cn('rounded-b-2xl shadow-xl overflow-hidden border border-t-0',
                dark ? 'border-white/10' : 'border-gray-200')}>
                <div className="mx-auto transition-all duration-300 bg-white"
                  style={{ maxWidth: previewDevice === 'mobile' ? 375 : 600 }}>
                  {blocks.map((b) => <BlockPreview key={b.id} block={b} dark={false} />)}
                  {blocks.length === 0 && (
                    <div className="py-24 text-center text-gray-300 text-[14px]">
                      <Mail className="w-10 h-10 mx-auto mb-3 text-gray-200" />
                      <p className="font-medium">Empty template</p>
                      <p className="text-[12px] mt-1">Switch to Edit mode to add blocks</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Three-panel builder — rounded cards with gaps */
          <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden gap-3 px-3 pb-3">

            {/* ── Left: Block palette ── */}
            <div className={cn('w-full lg:w-[250px] shrink-0 overflow-y-auto rounded-2xl border max-h-[36vh] lg:max-h-none',
              dark ? 'bg-[#111f17] border-white/[0.06]' : 'bg-white border-gray-200/60')}>

              {/* Template presets */}
              <div className="p-4">
                <p className={cn('text-[10px] font-bold uppercase tracking-[0.12em] mb-2.5',
                  dark ? 'text-white/30' : 'text-gray-400')}>
                  Start From Preset
                </p>
                <div className="space-y-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => loadPreset(preset)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all border cursor-pointer group/preset',
                        dark
                          ? 'border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/[0.1]'
                          : 'border-gray-100 bg-white hover:border-rosegold-100 hover:shadow-md hover:shadow-rosegold-500/5',
                      )}
                    >
                      <div
                        className={cn('w-10 h-12 rounded-lg shrink-0 border relative overflow-hidden transition-shadow',
                          dark ? 'border-white/[0.06]' : 'border-gray-200/70',
                          'group-hover/preset:shadow-md group-hover/preset:shadow-rosegold-500/10')}
                        style={{ background: preset.preview }}
                      >
                        <div className={cn('absolute -bottom-px -right-px rounded-tl-md px-1.5 py-0.5 text-[8px] font-bold',
                          dark ? 'bg-white/80 text-gray-600' : 'bg-white/90 text-gray-600')}>
                          {preset.blocks().length}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className={cn('text-[12px] font-semibold leading-tight', dark ? 'text-white/70' : 'text-gray-700')}>
                          {preset.label}
                        </p>
                        <p className={cn('text-[10px] leading-tight mt-0.5 truncate', dark ? 'text-white/25' : 'text-gray-400')}>
                          {preset.desc}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Block types */}
              <div className={cn('p-4 pt-3 border-t', dark ? 'border-white/[0.05]' : 'border-gray-100')}>
                <p className={cn('text-[10px] font-bold uppercase tracking-[0.12em] mb-2.5',
                  dark ? 'text-white/30' : 'text-gray-400')}>
                  Add Blocks
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {BLOCK_TYPES.map(({ type, label, icon: Ic }) => (
                    <button
                      key={type}
                      onClick={() => addBlock(type)}
                      className={cn(
                        'flex flex-col items-center gap-1.5 px-2 py-3.5 rounded-xl text-center transition-all border cursor-pointer group/block',
                        dark
                          ? 'border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/[0.1] text-white/40 hover:text-white/70'
                          : 'border-gray-200/80 bg-white hover:border-rosegold-300 hover:shadow-md hover:shadow-rosegold-500/10 text-gray-500 hover:text-rosegold-600',
                      )}
                    >
                      <Ic className="w-5 h-5 transition-transform group-hover/block:scale-110" />
                      <span className="text-[10px] font-semibold leading-tight">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Merge fields */}
              <div className={cn('px-4 pb-3 pt-3 border-t', dark ? 'border-white/[0.05]' : 'border-gray-100')}>
                <p className={cn('text-[10px] font-bold uppercase tracking-[0.12em] mb-2',
                  dark ? 'text-white/30' : 'text-gray-400')}>
                  Merge Variables
                </p>
                <input
                  value={variables}
                  onChange={(e) => setVariables(e.target.value)}
                  placeholder="name, email, amount..."
                  className={cn(inputCls, 'text-[11px]')}
                />
                <p className={cn('text-[10px] mt-1.5 leading-relaxed', dark ? 'text-white/15' : 'text-gray-400')}>
                  Use {'{{var}}'} in text blocks
                </p>
              </div>

              {/* Active toggle */}
              <div className={cn('px-4 pb-4 pt-3 border-t', dark ? 'border-white/[0.05]' : 'border-gray-100')}>
                <div className="flex items-center justify-between">
                  <span className={cn('text-[11px] font-semibold', dark ? 'text-white/40' : 'text-gray-500')}>
                    Active
                  </span>
                  <button
                    type="button"
                    onClick={() => setActive(!active)}
                    className={cn('relative w-9 h-5 rounded-full transition-colors border-none cursor-pointer',
                      active ? 'bg-rosegold-500' : dark ? 'bg-white/15' : 'bg-gray-300')}
                  >
                    <span className={cn('absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform shadow-sm',
                      active ? 'left-[18px]' : 'left-0.5')} />
                  </button>
                </div>
              </div>
            </div>

            {/* ── Center: Canvas ── */}
            <div className="flex-1 min-w-0 min-h-[55vh] lg:min-h-0 overflow-y-auto flex justify-center py-6 px-4 rounded-2xl"
              style={{
                background: dark ? '#0d1610' : '#e8ecf0',
                backgroundImage: dark
                  ? 'radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)'
                  : 'radial-gradient(circle, #d1d5db 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}>
              <div className="w-full max-w-[620px]">
                {/* Canvas header */}
                <div className="flex items-center justify-between mb-3 px-1">
                  <p className={cn('text-[11px] font-semibold', dark ? 'text-white/30' : 'text-gray-500')}>
                    {blocks.length} block{blocks.length !== 1 ? 's' : ''}
                  </p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded capitalize"
                    style={{ backgroundColor: dark ? catColor.darkBg : catColor.bg, color: dark ? catColor.darkColor : catColor.color }}>
                    {categoryLabel}
                  </span>
                </div>

                {/* Browser chrome bar */}
                <div className={cn('rounded-t-2xl border border-b-0 px-4 py-2.5 flex items-center gap-2',
                  dark ? 'bg-[#1a2420] border-white/10' : 'bg-gray-100 border-gray-200')}>
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-yellow-400" />
                    <div className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                  <div className={cn('flex-1 text-center text-[10px] font-medium',
                    dark ? 'text-white/20' : 'text-gray-400')}>
                    600px email canvas
                  </div>
                </div>

                {/* Email canvas */}
                <div className={cn('rounded-b-2xl p-5 min-h-[450px] border border-t-0',
                  dark ? 'bg-[#111f17] border-white/10' : 'bg-white border-gray-200')}
                  style={{ boxShadow: dark ? 'none' : '0 25px 50px -12px rgba(0,0,0,0.12), 0 0 0 1px rgba(255,255,255,0.5) inset' }}>
                  {blocks.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-center justify-center py-20 text-center"
                    >
                      <div className="w-20 h-20 rounded-2xl flex items-center justify-center mb-5 relative"
                        style={{ background: dark ? 'rgba(16,185,129,0.08)' : 'linear-gradient(135deg, #ecfdf5, #eff6ff, #f5f3ff)' }}>
                        <Mail className={cn('w-8 h-8', dark ? 'text-rosegold-500/40' : 'text-rosegold-500/50')} />
                        <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rosegold-500 flex items-center justify-center text-white text-[10px] font-bold shadow-sm">+</div>
                      </div>
                      <p className={cn('text-[16px] font-bold', dark ? 'text-white/70' : 'text-gray-800')}>Start building your template</p>
                      <p className={cn('text-[13px] mt-2 max-w-xs leading-relaxed', dark ? 'text-white/30' : 'text-gray-400')}>
                        Click blocks from the left panel or load a preset to begin designing your email.
                      </p>
                    </motion.div>
                  ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                        {blocks.map((b, i) => (
                          <SortableBlock
                            key={b.id}
                            block={b}
                            isSelected={selectedId === b.id}
                            onSelect={setSelectedId}
                            onDelete={deleteBlock}
                            onMoveUp={moveUp}
                            onMoveDown={moveDown}
                            onBlockChange={updateBlock}
                            isFirst={i === 0}
                            isLast={i === blocks.length - 1}
                            dark={dark}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                  )}
                </div>
              </div>
            </div>

            {/* ── Right: Properties panel ── */}
            <div className={cn('w-full lg:w-[300px] shrink-0 overflow-y-auto p-4 rounded-2xl border max-h-[45vh] lg:max-h-none',
              dark ? 'bg-[#111f17] border-white/[0.06]' : 'bg-white border-gray-200/60')}>
              <PropertiesPanel
                block={selectedBlock}
                onChange={updateBlock}
                dark={dark}
              />
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
