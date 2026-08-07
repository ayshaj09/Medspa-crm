import { useEffect, useMemo, useState } from 'react';
import {
  Send,
  MailOpen,
  MailX,
  AlertTriangle,
  Clock,
  Image as ImageIcon,
  Loader2,
  Check,
  Plus,
  Eye,
  Pencil,
  Search,
  Zap,
  Trash2,
  GitBranch,
  Users,
} from 'lucide-react';
import StatCard from '../components/ui/StatCard.jsx';
import Toggle from '../components/ui/Toggle.jsx';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import RichTextEditor from '../components/ui/RichTextEditor.jsx';
import {
  fetchEmailTemplate,
  saveEmailTemplate,
  fetchCampaignTemplates,
  createCampaignTemplate,
  updateCampaignTemplate,
  setCampaignTemplateActive,
  previewSegment,
  fetchCampaigns,
  fetchCampaign,
  createCampaign,
  sendCampaign,
  fetchCampaignAnalytics,
  fetchEmailLogs,
  triggerFollowUp,
  fetchSequences,
  createSequence,
  updateSequence,
  setSequenceActive,
  fetchSequenceEnrollments,
} from '../lib/api.js';
import { LEAD_STAGES, STAGE_LABELS } from '../lib/leadStages.js';
import {
  EMAIL_DESIGN_PRESETS,
  BORDER_RADIUS_OPTIONS,
  BUTTON_SHAPE_OPTIONS,
  BODY_ALIGN_OPTIONS,
  FONT_FAMILY_OPTIONS,
  DEFAULT_DESIGN,
  previewStyles,
} from '../lib/emailDesignPresets.js';

const TABS = ['Confirmation Email', 'Campaign Templates', 'Audience & Send', 'Sequences', 'Analytics'];
const PLACEHOLDER_TAGS = ['{{patient_name}}', '{{clinic_name}}', '{{appointment_date}}'];

const CAMPAIGN_TEMPLATE_CATEGORIES = ['operational', 'nurture', 'campaign', 'recall'];
const CATEGORY_LABELS = {
  operational: 'Operational',
  nurture: 'Nurture',
  campaign: 'Campaign',
  recall: 'Recall',
};
const CATEGORY_TONE = {
  operational: 'neutral',
  nurture: 'success',
  campaign: 'warning',
  recall: 'danger',
};

const SAMPLE_MERGE_CONTEXT = {
  patient: { firstName: 'Jane', lastName: 'Doe', email: 'jane.doe@example.com' },
  clinic: { name: 'Glow Medspa' },
  appointment: { date: 'Friday, March 14 at 2:00 PM' },
};

// Client-side mirror of the backend's dotted {{a.b}} merge tag renderer,
// used only to illustrate the preview - the real send always renders
// server-side with the actual patient/workspace data.
function renderSample(template) {
  if (!template) return '';
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, path) => {
    const value = path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), SAMPLE_MERGE_CONTEXT);
    return value === undefined ? '' : String(value);
  });
}

function formatDateTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// ---------------------------------------------------------------------------
// Shared design-editor building blocks - used by both the Confirmation Email
// tab and Campaign Templates' Design mode, so the two stay visually and
// interactively consistent.
// ---------------------------------------------------------------------------
function PresetGallery({ onSelect, showUseCase = false }) {
  return (
    <div className="glass-card p-4">
      <p className="mb-3 text-sm font-semibold text-ink">
        {showUseCase ? 'Start from a Premade Template' : 'Premade Designs'}
      </p>
      <div className={showUseCase ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'flex flex-wrap gap-2.5'}>
        {EMAIL_DESIGN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset)}
            title={preset.name}
            className={
              showUseCase
                ? 'group flex items-center gap-3 rounded-xl border border-champagne-300 bg-white/70 p-3 text-left transition hover:border-rosegold-400 hover:shadow-soft'
                : 'group flex items-center gap-2 rounded-xl border border-champagne-300 bg-white/70 py-1.5 pl-1.5 pr-3 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700'
            }
          >
            <span
              className={`shrink-0 rounded-lg border border-champagne-300 ${showUseCase ? 'h-10 w-10' : 'h-6 w-6'}`}
              style={{ backgroundColor: preset.swatch }}
            />
            {showUseCase ? (
              <span>
                <span className="block text-sm font-medium text-ink">{preset.campaignUseCase}</span>
                <span className="block text-xs text-ink-400">{preset.name}</span>
              </span>
            ) : (
              preset.name
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function DesignStylePanel({ design, onChange }) {
  return (
    <div className="glass-card p-6">
      <h3 className="mb-4 text-sm font-semibold text-ink">Design</h3>
      <DesignFields design={design} onChange={onChange} />
    </div>
  );
}

function DesignFields({ design, onChange }) {
  const d = { ...DEFAULT_DESIGN, ...design };
  function set(field, value) {
    onChange({ ...d, [field]: value });
  }

  return (
    <div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Header Background</label>
            <input
              type="color"
              value={d.headerBgColor}
              onChange={(e) => set('headerBgColor', e.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Header Text</label>
            <input
              type="color"
              value={d.headerTextColor}
              onChange={(e) => set('headerTextColor', e.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Border Color</label>
            <input
              type="color"
              value={d.borderColor}
              onChange={(e) => set('borderColor', e.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Border Radius</label>
            <select
              value={d.borderRadius}
              onChange={(e) => set('borderRadius', e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              {BORDER_RADIUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Body Text Color</label>
            <input
              type="color"
              value={d.bodyTextColor}
              onChange={(e) => set('bodyTextColor', e.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Body Alignment</label>
            <select
              value={d.bodyAlign}
              onChange={(e) => set('bodyAlign', e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              {BODY_ALIGN_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Button Shape</label>
            <select
              value={d.buttonShape}
              onChange={(e) => set('buttonShape', e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              {BUTTON_SHAPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Font</label>
            <select
              value={d.fontFamily}
              onChange={(e) => set('fontFamily', e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              {FONT_FAMILY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmailPreviewCard({ design, subject, logoText, bodyText, bodyIsHtml, ctaText, ctaColor }) {
  const s = previewStyles(design);
  return (
    <div
      className="mx-auto max-w-md overflow-hidden"
      style={{ fontFamily: s.fontFamily, border: `1px solid ${s.borderColor}`, borderRadius: s.borderRadius }}
    >
      {subject && (
        <div className="border-b px-4 py-2.5" style={{ borderColor: s.borderColor }}>
          <p className="text-[11px] uppercase tracking-wide text-ink-300">Subject</p>
          <p className="truncate text-sm font-medium text-ink">{subject}</p>
        </div>
      )}
      {logoText && (
        <div
          className="flex items-center justify-center gap-2 py-5 text-lg font-semibold"
          style={{ backgroundColor: s.headerBgColor, color: s.headerTextColor }}
        >
          <ImageIcon size={16} />
          <span>{logoText}</span>
        </div>
      )}
      <div className="space-y-4 px-6 py-8" style={{ textAlign: s.bodyAlign }}>
        {bodyIsHtml ? (
          <div
            className="text-sm leading-relaxed [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5"
            style={{ color: s.bodyTextColor }}
            dangerouslySetInnerHTML={{ __html: bodyText }}
          />
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: s.bodyTextColor }}>
            {bodyText}
          </p>
        )}
        {ctaText && (
          <button
            className="px-6 py-2.5 text-sm font-medium text-white shadow-soft"
            style={{ backgroundColor: ctaColor, borderRadius: s.buttonRadius }}
          >
            {ctaText}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 1: Confirmation Email - the single per-workspace branding used on the
// patient booking confirmation, distinct from the campaign template library
// below.
// ---------------------------------------------------------------------------
const EMPTY_CONFIRMATION_FORM = {
  logoText: '',
  bodyTemplate: '',
  ctaText: '',
  ctaColor: '#B76E79',
  ctaUrl: '',
  design: DEFAULT_DESIGN,
};

function ConfirmationEmailEditor() {
  const [form, setForm] = useState(EMPTY_CONFIRMATION_FORM);
  const [subTab, setSubTab] = useState('content');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchEmailTemplate()
      .then((template) => {
        if (!cancelled) setForm({ ...EMPTY_CONFIRMATION_FORM, ...template });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setSaved(false);
  }

  function insertTag(tag) {
    update('bodyTemplate', `${form.bodyTemplate} ${tag}`.trim());
  }

  function applyPreset(preset) {
    setForm((f) => ({ ...f, design: preset.design, ctaColor: preset.ctaColor }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const updated = await saveEmailTemplate(form);
      setForm({ ...EMPTY_CONFIRMATION_FORM, ...updated });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
        <Loader2 size={16} className="animate-spin" /> Loading template…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PresetGallery onSelect={applyPreset} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="glass-card p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1">
                {[
                  { key: 'content', label: 'Content' },
                  { key: 'design', label: 'Design' },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setSubTab(t.key)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                      subTab === t.key ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
              >
                {saved ? <Check size={15} /> : null}
                {saving ? 'Saving…' : saved ? 'Saved' : 'Save Template'}
              </button>
            </div>

            {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">{error}</p>}

            {subTab === 'content' ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-600">Header Logo Text</label>
                  <input
                    value={form.logoText}
                    onChange={(e) => update('logoText', e.target.value)}
                    placeholder="Your clinic name"
                    className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-600">Body Text</label>
                  <textarea
                    rows={5}
                    value={form.bodyTemplate}
                    onChange={(e) => update('bodyTemplate', e.target.value)}
                    className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PLACEHOLDER_TAGS.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => insertTag(tag)}
                        className="rounded-full border border-champagne-300 px-2.5 py-1 text-xs text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink-600">CTA Button Text</label>
                    <input
                      value={form.ctaText}
                      onChange={(e) => update('ctaText', e.target.value)}
                      className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink-600">CTA Color</label>
                    <input
                      type="color"
                      value={form.ctaColor}
                      onChange={(e) => update('ctaColor', e.target.value)}
                      className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-600">CTA Button Link</label>
                  <input
                    value={form.ctaUrl}
                    onChange={(e) => update('ctaUrl', e.target.value)}
                    placeholder="https://your-clinic.com/book"
                    className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                </div>
              </div>
            ) : (
              <DesignFields design={form.design} onChange={(design) => update('design', design)} />
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <p className="mb-3 text-sm font-semibold text-ink">Live Preview</p>
          <div className="glass-card p-6">
            <EmailPreviewCard
              design={form.design}
              logoText={form.logoText}
              bodyText={form.bodyTemplate}
              ctaText={form.ctaText}
              ctaColor={form.ctaColor}
            />
          </div>
          <p className="mt-3 text-center text-xs text-ink-400">
            This is what patients see in their confirmation email.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 2: Campaign Templates - the reusable, named template library used by
// campaigns and the automated follow-up job.
// ---------------------------------------------------------------------------
const EMPTY_TEMPLATE_FORM = {
  name: '',
  subject: '',
  category: 'campaign',
  mode: 'design',
  design: DEFAULT_DESIGN,
  content: '',
  headerText: '',
  ctaText: '',
  ctaColor: '#B76E79',
  ctaUrl: '',
  bodyHtml: '',
};

function CampaignTemplatesTab({ templates, loading, error, onCreated, onUpdated }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TEMPLATE_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [toggleError, setToggleError] = useState('');
  // Bumped on every "fresh form" open (create, edit, or start-from-preset) so
  // RichTextEditor knows to re-seed its contentEditable DOM from `content` -
  // it deliberately ignores state changes otherwise (see RichTextEditor.jsx).
  const [formVersion, setFormVersion] = useState(0);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_TEMPLATE_FORM);
    setFormError('');
    setFormVersion((v) => v + 1);
    setModalOpen(true);
  }

  function openEdit(template) {
    setEditingId(template.id);
    setForm({
      ...EMPTY_TEMPLATE_FORM,
      name: template.name,
      subject: template.subject,
      category: template.category,
      bodyHtml: template.bodyHtml,
      // A saved `design` means this template was built with the designer -
      // reopen it there. Otherwise (legacy, or last saved as raw HTML) open
      // in Custom HTML mode so the original markup is never silently lost.
      mode: template.design ? 'design' : 'html',
      design: template.design || DEFAULT_DESIGN,
      content: template.content || '',
      headerText: template.headerText || '',
      ctaText: template.ctaText || '',
      ctaColor: template.ctaColor || '#B76E79',
      ctaUrl: template.ctaUrl || '',
    });
    setFormError('');
    setFormVersion((v) => v + 1);
    setModalOpen(true);
  }

  // Main-page gallery: opens a brand-new template already filled in with the
  // preset's design AND ready-to-send sample copy, so picking one feels like
  // starting from a real template, not just a color swatch.
  function startFromPreset(preset) {
    setEditingId(null);
    setForm({
      ...EMPTY_TEMPLATE_FORM,
      name: preset.campaignUseCase || preset.name,
      category: preset.campaignCategory || 'campaign',
      subject: preset.sampleSubject || '',
      mode: 'design',
      design: preset.design,
      content: preset.sampleContent || '',
      headerText: preset.sampleHeaderText || '',
      ctaText: preset.sampleCtaText || '',
      ctaColor: preset.ctaColor,
    });
    setFormError('');
    setFormVersion((v) => v + 1);
    setModalOpen(true);
  }

  // In-modal gallery (mid-edit): only reskins colors, never touches copy
  // already typed - swapping `content` here wouldn't even show up in the
  // rich-text editor without also remounting it (and remounting mid-typing
  // would be a jarring way to lose your cursor position).
  function applyPreset(preset) {
    setForm((f) => ({ ...f, design: preset.design, ctaColor: preset.ctaColor }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload =
        form.mode === 'design'
          ? {
              name: form.name,
              subject: form.subject,
              category: form.category,
              design: form.design,
              content: form.content,
              headerText: form.headerText,
              ctaText: form.ctaText,
              ctaColor: form.ctaColor,
              ctaUrl: form.ctaUrl,
            }
          : { name: form.name, subject: form.subject, category: form.category, bodyHtml: form.bodyHtml };

      if (editingId) {
        const updated = await updateCampaignTemplate(editingId, payload);
        onUpdated(updated);
      } else {
        const created = await createCampaignTemplate(payload);
        onCreated(created);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(template) {
    setToggleError('');
    try {
      const updated = await setCampaignTemplateActive(template.id, !template.isActive);
      onUpdated(updated);
    } catch (err) {
      setToggleError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <PresetGallery showUseCase onSelect={startFromPreset} />

      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-400">
          Reusable templates for campaigns and the automated 3-day unopened follow-up. Follow-ups always use the
          most recently created active <Badge tone="success">Nurture</Badge> template.
        </p>
        <button
          onClick={openCreate}
          className="flex shrink-0 items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
        >
          <Plus size={16} /> New Template
        </button>
      </div>

      {toggleError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{toggleError}</p>}

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading templates…
        </div>
      )}
      {!loading && error && <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>}

      {!loading && !error && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Subject</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
                  <td className="px-5 py-3.5 font-medium text-ink">{t.name}</td>
                  <td className="px-5 py-3.5 max-w-xs truncate text-ink-600">{t.subject}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={CATEGORY_TONE[t.category]}>{CATEGORY_LABELS[t.category]}</Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Toggle checked={t.isActive} onChange={() => toggleActive(t)} label={`Toggle ${t.name}`} />
                      <span className={t.isActive ? 'text-sage-600' : 'text-ink-400'}>
                        {t.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPreviewTemplate(t)}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        <Eye size={13} /> Preview
                      </button>
                      <button
                        onClick={() => openEdit(t)}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {templates.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-ink-400">
                    No campaign templates yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Template' : 'New Template'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{formError}</p>}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Template Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="3-Day Unopened Follow-Up"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                {CAMPAIGN_TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
              {form.category === 'nurture' && (
                <p className="mt-1 text-xs text-ink-400">
                  The most recently created active Nurture template is used for automated follow-ups.
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Subject</label>
              <input
                required
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="We miss you, {{patient.firstName}}!"
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
          </div>

          <div className="flex gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1 w-fit">
            {[
              { key: 'design', label: 'Design' },
              { key: 'html', label: 'Custom HTML' },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setForm((f) => ({ ...f, mode: m.key }))}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  form.mode === m.key ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {form.mode === 'design' ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
              <div className="space-y-4 lg:col-span-3">
                <PresetGallery onSelect={applyPreset} />

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-600">Header Text</label>
                  <p className="mb-1.5 text-xs text-ink-400">
                    Shown inside the colored header bar below (e.g. your clinic name).
                  </p>
                  <input
                    value={form.headerText}
                    onChange={(e) => setForm((f) => ({ ...f, headerText: e.target.value }))}
                    placeholder="{{clinic.name}}"
                    className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-600">Email Message</label>
                  <p className="mb-1.5 text-xs text-ink-400">
                    Write it like a normal email - use the toolbar for bold/italic/links/bullets, no HTML needed.
                  </p>
                  <RichTextEditor
                    value={form.content}
                    onChange={(html) => setForm((f) => ({ ...f, content: html }))}
                    placeholder="Hi {{patient.firstName}}, ..."
                    mergeTags={['{{patient.firstName}}', '{{clinic.name}}', '{{appointment.date}}']}
                    resetKey={formVersion}
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink-600">Button Text</label>
                    <input
                      value={form.ctaText}
                      onChange={(e) => setForm((f) => ({ ...f, ctaText: e.target.value }))}
                      placeholder="Book Now (optional)"
                      className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink-600">Button Color</label>
                    <input
                      type="color"
                      value={form.ctaColor}
                      onChange={(e) => setForm((f) => ({ ...f, ctaColor: e.target.value }))}
                      className="h-[42px] w-full cursor-pointer rounded-xl border border-champagne-300 bg-white/70"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink-600">Button Link</label>
                    <input
                      value={form.ctaUrl}
                      onChange={(e) => setForm((f) => ({ ...f, ctaUrl: e.target.value }))}
                      placeholder="https://…"
                      className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                    />
                  </div>
                </div>

                <DesignStylePanel design={form.design} onChange={(design) => setForm((f) => ({ ...f, design }))} />
              </div>

              <div className="lg:col-span-2">
                <div className="lg:sticky lg:top-0">
                  <p className="mb-2 text-sm font-semibold text-ink">Live Preview</p>
                  <div className="glass-card p-5">
                    <EmailPreviewCard
                      design={form.design}
                      subject={renderSample(form.subject)}
                      logoText={renderSample(form.headerText)}
                      bodyText={renderSample(form.content)}
                      bodyIsHtml
                      ctaText={form.ctaText}
                      ctaColor={form.ctaColor}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Body (HTML)</label>
              <textarea
                required
                rows={8}
                value={form.bodyHtml}
                onChange={(e) => setForm((f) => ({ ...f, bodyHtml: e.target.value }))}
                placeholder="<p>Hi {{patient.firstName}}, ...</p>"
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {['{{patient.firstName}}', '{{clinic.name}}', '{{appointment.date}}'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, bodyHtml: `${f.bodyHtml} ${tag}`.trim() }))}
                    className="rounded-full border border-champagne-300 px-2.5 py-1 text-xs text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-champagne-300 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-champagne-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!previewTemplate} onClose={() => setPreviewTemplate(null)} title="Template Preview">
        {previewTemplate && (
          <div>
            <p className="mb-3 text-xs text-ink-400">Rendered with sample data - not a real patient.</p>
            <div className="glass-card overflow-hidden p-0">
              <div className="border-b border-champagne-200 bg-champagne-100/70 px-4 py-3">
                <p className="text-xs text-ink-400">Subject</p>
                <p className="text-sm font-medium text-ink">{renderSample(previewTemplate.subject)}</p>
              </div>
              <div
                className="px-4 py-4 text-sm text-ink-600"
                dangerouslySetInnerHTML={{ __html: renderSample(previewTemplate.bodyHtml) }}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 3: Audience & Send - segment builder + live counter + campaign
// creation + send/progress.
// ---------------------------------------------------------------------------
const EMPTY_SEGMENT = {
  tags: '',
  leadStatus: '',
  serviceCategory: '',
  minDaysSinceLastVisit: '',
  excludeBounced: true,
  excludeUnsubscribed: true,
};

function segmentToPayload(segment) {
  return {
    tags: segment.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    leadStatus: segment.leadStatus,
    serviceCategory: segment.serviceCategory.trim(),
    minDaysSinceLastVisit: segment.minDaysSinceLastVisit === '' ? null : Number(segment.minDaysSinceLastVisit),
    excludeBounced: segment.excludeBounced,
    excludeUnsubscribed: segment.excludeUnsubscribed,
  };
}

function AudienceSendTab({ templates, campaigns, setCampaigns }) {
  const [segment, setSegment] = useState(EMPTY_SEGMENT);
  const [count, setCount] = useState(null);
  const [counting, setCounting] = useState(false);

  const [title, setTitle] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [sendingId, setSendingId] = useState(null);
  const [sendError, setSendError] = useState('');

  const activeTemplates = useMemo(() => templates.filter((t) => t.isActive), [templates]);

  // Debounced live recipient count as filters change.
  useEffect(() => {
    let cancelled = false;
    setCounting(true);
    const timer = setTimeout(() => {
      previewSegment(segmentToPayload(segment))
        .then((n) => {
          if (!cancelled) setCount(n);
        })
        .catch(() => {
          if (!cancelled) setCount(null);
        })
        .finally(() => {
          if (!cancelled) setCounting(false);
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [segment]);

  // Poll any campaign currently mid-send for live progress.
  useEffect(() => {
    const processing = campaigns.filter((c) => c.status === 'processing');
    if (processing.length === 0) return undefined;
    const interval = setInterval(() => {
      Promise.all(processing.map((c) => fetchCampaign(c.id))).then((updated) => {
        setCampaigns((prev) => prev.map((c) => updated.find((u) => u.id === c.id) || c));
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [campaigns, setCampaigns]);

  async function handleCreateCampaign(e) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const campaign = await createCampaign({
        title,
        templateId,
        targetSegment: segmentToPayload(segment),
        scheduledAt: scheduledAt || undefined,
      });
      setCampaigns((prev) => [campaign, ...prev]);
      setTitle('');
      setTemplateId('');
      setScheduledAt('');
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleSend(campaign) {
    setSendError('');
    setSendingId(campaign.id);
    try {
      const updated = await sendCampaign(campaign.id);
      setCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <h3 className="mb-4 text-sm font-semibold text-ink">Audience Filters</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Lead Status</label>
            <select
              value={segment.leadStatus}
              onChange={(e) => setSegment((s) => ({ ...s, leadStatus: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              <option value="">Any</option>
              {LEAD_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABELS[stage]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Service Category</label>
            <input
              value={segment.serviceCategory}
              onChange={(e) => setSegment((s) => ({ ...s, serviceCategory: e.target.value }))}
              placeholder="e.g. Botox"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Within Last N Days</label>
            <input
              type="number"
              min="0"
              value={segment.minDaysSinceLastVisit}
              onChange={(e) => setSegment((s) => ({ ...s, minDaysSinceLastVisit: e.target.value }))}
              placeholder="90"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Tags (comma-separated)</label>
            <input
              value={segment.tags}
              onChange={(e) => setSegment((s) => ({ ...s, tags: e.target.value }))}
              placeholder="vip, referral"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={segment.excludeBounced}
              onChange={(e) => setSegment((s) => ({ ...s, excludeBounced: e.target.checked }))}
              className="h-4 w-4 rounded border-champagne-300 text-rosegold-500 focus:ring-rosegold-200"
            />
            Exclude Bounced Emails
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={segment.excludeUnsubscribed}
              onChange={(e) => setSegment((s) => ({ ...s, excludeUnsubscribed: e.target.checked }))}
              className="h-4 w-4 rounded border-champagne-300 text-rosegold-500 focus:ring-rosegold-200"
            />
            Exclude Unsubscribed
          </label>
        </div>

        <div className="mt-5 rounded-xl bg-rosegold-100/60 px-4 py-3 text-center">
          <p className="text-sm font-medium text-rosegold-700">
            {counting ? (
              <span className="flex items-center justify-center gap-1.5">
                <Loader2 size={14} className="animate-spin" /> Counting…
              </span>
            ) : (
              `Total Matching Recipients: ${count ?? '—'} Patients`
            )}
          </p>
        </div>
      </div>

      <div className="glass-card p-6">
        <h3 className="mb-4 text-sm font-semibold text-ink">Create Campaign</h3>
        {createError && <p className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{createError}</p>}
        <form onSubmit={handleCreateCampaign} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Campaign Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Spring Botox Recall"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Template</label>
            <select
              required
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              <option value="" disabled>
                Select a template…
              </option>
              {activeTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {activeTemplates.length === 0 && (
              <p className="mt-1 text-xs text-ink-400">Add an active template under Campaign Templates first.</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Schedule (optional)</label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={creating}
              className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
            >
              <Plus size={16} /> {creating ? 'Creating…' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="border-b border-champagne-200 bg-champagne-100/60 px-5 py-3">
          <h3 className="text-sm font-semibold text-ink">Campaigns</h3>
        </div>
        {sendError && <p className="px-5 py-3 text-sm text-red-600">{sendError}</p>}
        <table className="w-full text-left text-sm">
          <thead className="border-b border-champagne-200 text-xs uppercase tracking-wide text-ink-400">
            <tr>
              <th className="px-5 py-3 font-medium">Title</th>
              <th className="px-5 py-3 font-medium">Template</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Progress</th>
              <th className="px-5 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => {
              const total = c.stats?.totalRecipients || 0;
              const sent = c.stats?.totalSent || 0;
              const pct = total > 0 ? Math.round((sent / total) * 100) : 0;
              return (
                <tr key={c.id} className="border-b border-champagne-100">
                  <td className="px-5 py-3.5 font-medium text-ink">{c.title}</td>
                  <td className="px-5 py-3.5 text-ink-600">{c.templateName || '—'}</td>
                  <td className="px-5 py-3.5">
                    <Badge
                      tone={
                        c.status === 'completed'
                          ? 'success'
                          : c.status === 'processing'
                          ? 'warning'
                          : c.status === 'scheduled'
                          ? 'info'
                          : 'neutral'
                      }
                    >
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    {c.status === 'processing' || c.status === 'completed' ? (
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-champagne-200">
                          <div
                            className="h-full rounded-full bg-rosegold-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-ink-400">
                          {sent}/{total}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-ink-300">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    {(c.status === 'draft' || c.status === 'scheduled') && (
                      <button
                        onClick={() => handleSend(c)}
                        disabled={sendingId === c.id}
                        className="flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
                      >
                        <Send size={12} /> {sendingId === c.id ? 'Starting…' : 'Send Now'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-ink-400">
                  No campaigns yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 4: Sequences - multi-step drip emails, auto-enrolled off real CRM
// events (form submitted / appointment booked / procedure completed).
// "Open = stop": a patient who opens any step is pulled out of the drip.
// ---------------------------------------------------------------------------
const TRIGGER_LABELS = {
  form_submitted: 'Form Submitted',
  appointment_booked: 'Appointment Booked',
  post_treatment: 'Post-Treatment',
};
const TRIGGER_EVENTS = Object.keys(TRIGGER_LABELS);

const ENROLLMENT_STATUS_LABELS = {
  active: 'Active',
  completed: 'Completed',
  stopped_opened: 'Stopped (Opened)',
  stopped_bounced: 'Stopped (Bounced)',
};
const ENROLLMENT_STATUS_TONE = {
  active: 'warning',
  completed: 'success',
  stopped_opened: 'info',
  stopped_bounced: 'danger',
};

const STEP_STATUS_LABELS = { pending: 'Pending', sent: 'Sent', skipped: 'Skipped', failed: 'Failed' };
const STEP_STATUS_TONE = { pending: 'neutral', sent: 'success', skipped: 'neutral', failed: 'danger' };

const EMPTY_STEP = { delayHours: 24, subject: '', bodyHtml: '' };
const EMPTY_SEQUENCE_FORM = {
  title: '',
  description: '',
  triggerEvent: 'form_submitted',
  steps: [{ ...EMPTY_STEP }],
};

function SequenceEnrollmentsDrawer({ sequence, onClose }) {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sequence) return;
    let cancelled = false;
    setLoading(true);
    fetchSequenceEnrollments(sequence.id)
      .then((data) => {
        if (!cancelled) setEnrollments(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sequence]);

  return (
    <Drawer open={!!sequence} onClose={onClose} title={sequence ? `${sequence.title} — Enrollments` : ''}>
      {loading && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading enrollments…
        </div>
      )}
      {!loading && error && <p className="py-8 text-center text-sm text-red-600">{error}</p>}
      {!loading && !error && (
        <div className="space-y-4">
          {enrollments.map((e) => (
            <div key={e.id} className="rounded-xl border border-champagne-200 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-ink">{e.patientName}</p>
                  <p className="text-xs text-ink-400">{e.patientEmail}</p>
                </div>
                <Badge tone={ENROLLMENT_STATUS_TONE[e.status]}>{ENROLLMENT_STATUS_LABELS[e.status]}</Badge>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {e.steps.map((s) => (
                  <span
                    key={s.stepNumber}
                    className="flex items-center gap-1 rounded-full bg-champagne-100 px-2 py-1 text-[11px] text-ink-600"
                  >
                    Step {s.stepNumber}
                    <Badge tone={STEP_STATUS_TONE[s.status]}>{STEP_STATUS_LABELS[s.status]}</Badge>
                  </span>
                ))}
              </div>
            </div>
          ))}
          {enrollments.length === 0 && (
            <p className="py-8 text-center text-sm text-ink-400">No one has been enrolled in this sequence yet.</p>
          )}
        </div>
      )}
    </Drawer>
  );
}

function SequencesTab() {
  const [sequences, setSequences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toggleError, setToggleError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_SEQUENCE_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewingSequence, setViewingSequence] = useState(null);

  function load() {
    setLoading(true);
    fetchSequences()
      .then(setSequences)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_SEQUENCE_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(sequence) {
    setEditingId(sequence.id);
    setForm({
      title: sequence.title,
      description: sequence.description,
      triggerEvent: sequence.triggerEvent,
      steps: sequence.steps.map(({ delayHours, subject, bodyHtml }) => ({ delayHours, subject, bodyHtml })),
    });
    setFormError('');
    setModalOpen(true);
  }

  function updateStep(index, field, value) {
    setForm((f) => ({
      ...f,
      steps: f.steps.map((s, i) => (i === index ? { ...s, [field]: value } : s)),
    }));
  }

  function addStep() {
    setForm((f) => ({ ...f, steps: [...f.steps, { ...EMPTY_STEP }] }));
  }

  function removeStep(index) {
    setForm((f) => ({ ...f, steps: f.steps.filter((_, i) => i !== index) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = { ...form, steps: form.steps.map((s) => ({ ...s, delayHours: Number(s.delayHours) })) };
      if (editingId) {
        const updated = await updateSequence(editingId, payload);
        setSequences((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      } else {
        const created = await createSequence(payload);
        setSequences((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(sequence) {
    setToggleError('');
    try {
      const updated = await setSequenceActive(sequence.id, !sequence.isActive);
      setSequences((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setToggleError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-400">
          Multi-step drip emails, auto-enrolled the moment a patient submits the intake form, books an appointment,
          or finishes a treatment. A patient who opens any step is pulled out of the drip automatically.
        </p>
        <button
          onClick={openCreate}
          className="flex shrink-0 items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
        >
          <Plus size={16} /> New Sequence
        </button>
      </div>

      {toggleError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{toggleError}</p>}

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading sequences…
        </div>
      )}
      {!loading && error && <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>}

      {!loading && !error && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Trigger</th>
                <th className="px-5 py-3 font-medium">Steps</th>
                <th className="px-5 py-3 font-medium">Enrollment</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sequences.map((s) => (
                <tr key={s.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
                  <td className="px-5 py-3.5 font-medium text-ink">{s.title}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone="neutral">{TRIGGER_LABELS[s.triggerEvent] || s.triggerEvent}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{s.steps.length}</td>
                  <td className="px-5 py-3.5 text-xs text-ink-600">
                    <span title="Active">{s.stats.active} active</span> ·{' '}
                    <span title="Completed">{s.stats.completed} done</span> ·{' '}
                    <span title="Opened (stopped)">{s.stats.opened} opened</span> ·{' '}
                    <span title="Bounced">{s.stats.bounced} bounced</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Toggle checked={s.isActive} onChange={() => toggleActive(s)} label={`Toggle ${s.title}`} />
                      <span className={s.isActive ? 'text-sage-600' : 'text-ink-400'}>
                        {s.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setViewingSequence(s)}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        <Users size={13} /> Enrollments
                      </button>
                      <button
                        onClick={() => openEdit(s)}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sequences.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-ink-400">
                    No sequences yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Sequence' : 'New Sequence'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{formError}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Sequence Name</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Post-Treatment Nurture"
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Trigger</label>
              <select
                value={form.triggerEvent}
                onChange={(e) => setForm((f) => ({ ...f, triggerEvent: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                {TRIGGER_EVENTS.map((t) => (
                  <option key={t} value={t}>
                    {TRIGGER_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Description (optional)</label>
            <input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="What this drip is for"
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-sm font-medium text-ink-600">
                <GitBranch size={14} /> Steps
              </label>
              <button
                type="button"
                onClick={addStep}
                className="flex items-center gap-1 rounded-lg border border-champagne-300 px-2.5 py-1 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
              >
                <Plus size={12} /> Add Step
              </button>
            </div>

            <div className="space-y-3">
              {form.steps.map((step, index) => (
                <div key={index} className="rounded-xl border border-champagne-300 bg-white/50 p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-ink-600">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-champagne-200 text-[11px]">
                        {index + 1}
                      </span>
                      Send after
                      <input
                        type="number"
                        min="0"
                        value={step.delayHours}
                        onChange={(e) => updateStep(index, 'delayHours', e.target.value)}
                        className="w-20 rounded-lg border border-champagne-300 bg-white/70 px-2 py-1 text-xs outline-none focus:border-rosegold-500"
                      />
                      hours
                    </div>
                    {form.steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(index)}
                        className="rounded-lg p-1 text-ink-300 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <input
                    required
                    value={step.subject}
                    onChange={(e) => updateStep(index, 'subject', e.target.value)}
                    placeholder="Subject"
                    className="mb-2 w-full rounded-lg border border-champagne-300 bg-white/70 px-3 py-2 text-sm outline-none focus:border-rosegold-500"
                  />
                  <textarea
                    required
                    rows={3}
                    value={step.bodyHtml}
                    onChange={(e) => updateStep(index, 'bodyHtml', e.target.value)}
                    placeholder="<p>Hi {{patient.firstName}}, ...</p>"
                    className="w-full rounded-lg border border-champagne-300 bg-white/70 px-3 py-2 font-mono text-xs outline-none focus:border-rosegold-500"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['{{patient.firstName}}', '{{clinic.name}}', '{{appointment.date}}'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => updateStep(index, 'bodyHtml', `${step.bodyHtml} ${tag}`.trim())}
                        className="rounded-full border border-champagne-300 px-2 py-0.5 text-[11px] text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-champagne-300 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-champagne-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Sequence'}
            </button>
          </div>
        </form>
      </Modal>

      <SequenceEnrollmentsDrawer sequence={viewingSequence} onClose={() => setViewingSequence(null)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 5: Analytics - top stat cards + patient email activity table.
// ---------------------------------------------------------------------------
function AnalyticsTab() {
  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [followUpError, setFollowUpError] = useState('');
  const [triggeringId, setTriggeringId] = useState(null);

  function load() {
    setLoading(true);
    Promise.all([fetchCampaignAnalytics(), fetchEmailLogs({ filter: filter === 'all' ? undefined : filter, search })])
      .then(([summaryData, logsData]) => {
        setSummary(summaryData);
        setLogs(logsData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, search]);

  async function handleTriggerFollowUp(log) {
    setFollowUpError('');
    setTriggeringId(log.id);
    try {
      await triggerFollowUp(log.id);
      load();
    } catch (err) {
      setFollowUpError(err.message);
    } finally {
      setTriggeringId(null);
    }
  }

  const openRate = summary && summary.totalSent > 0 ? ((summary.totalOpened / summary.totalSent) * 100).toFixed(1) : '0.0';
  const unopenedRate =
    summary && summary.totalSent > 0 ? ((summary.totalUnopened / summary.totalSent) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {summary && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Total Sent" value={summary.totalSent.toLocaleString()} icon={Send} />
          <StatCard label="Opened" value={`${summary.totalOpened.toLocaleString()} / ${openRate}%`} icon={MailOpen} tone="sage" />
          <StatCard label="Unopened" value={`${summary.totalUnopened.toLocaleString()} / ${unopenedRate}%`} icon={MailX} />
          <StatCard label="Bounced / Failed" value={summary.totalBounced.toLocaleString()} icon={AlertTriangle} tone="danger" />
          <StatCard
            label={`Follow-up Queue (${summary.followUpDelayDays}d)`}
            value={summary.followUpQueueCount.toLocaleString()}
            icon={Clock}
          />
        </div>
      )}

      <div className="glass-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne-200 bg-champagne-100/60 px-5 py-3">
          <div className="flex gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1">
            {['all', 'opened', 'unopened'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  filter === f ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient or email…"
              className="w-56 rounded-xl border border-champagne-300 bg-white/70 py-2 pl-8 pr-3 text-sm outline-none focus:border-rosegold-500"
            />
          </div>
        </div>

        {followUpError && <p className="px-5 py-3 text-sm text-red-600">{followUpError}</p>}

        {loading && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
            <Loader2 size={16} className="animate-spin" /> Loading activity…
          </div>
        )}
        {!loading && error && <p className="px-5 py-8 text-center text-sm text-red-600">{error}</p>}

        {!loading && !error && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-champagne-200 text-xs uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-5 py-3 font-medium">Patient</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Sent</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Opened At</th>
                <th className="px-5 py-3 font-medium">Follow-Up</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-champagne-100">
                  <td className="px-5 py-3.5 font-medium text-ink">{log.patientName}</td>
                  <td className="px-5 py-3.5 text-ink-600">{log.recipientEmail}</td>
                  <td className="px-5 py-3.5 text-ink-400">{formatDateTime(log.sentAt)}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={log.bounced ? 'danger' : log.opened ? 'success' : 'neutral'}>
                      {log.bounced ? 'Bounced' : log.opened ? 'Opened' : 'Sent'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{formatDateTime(log.openedAt) || 'Not Opened Yet'}</td>
                  <td className="px-5 py-3.5 text-ink-600">{log.followUpSent ? 'Yes' : 'No'}</td>
                  <td className="px-5 py-3.5">
                    {!log.opened && !log.followUpSent && !log.isFollowUp && (
                      <button
                        onClick={() => handleTriggerFollowUp(log)}
                        disabled={triggeringId === log.id}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700 disabled:opacity-60"
                      >
                        <Zap size={12} /> {triggeringId === log.id ? 'Sending…' : 'Trigger Follow-Up'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-ink-400">
                    No email activity yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
export default function MarketingPage() {
  const [tab, setTab] = useState(TABS[0]);

  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState('');

  const [campaigns, setCampaigns] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCampaignTemplates(), fetchCampaigns()])
      .then(([templatesData, campaignsData]) => {
        if (cancelled) return;
        setTemplates(templatesData);
        setCampaigns(campaignsData);
      })
      .catch((err) => {
        if (!cancelled) setTemplatesError(err.message);
      })
      .finally(() => {
        if (!cancelled) setTemplatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleTemplateCreated(template) {
    setTemplates((prev) => [template, ...prev]);
  }

  function handleTemplateUpdated(template) {
    setTemplates((prev) => prev.map((t) => (t.id === template.id ? template : t)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === t ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Confirmation Email' && <ConfirmationEmailEditor />}
      {tab === 'Campaign Templates' && (
        <CampaignTemplatesTab
          templates={templates}
          loading={templatesLoading}
          error={templatesError}
          onCreated={handleTemplateCreated}
          onUpdated={handleTemplateUpdated}
        />
      )}
      {tab === 'Audience & Send' && (
        <AudienceSendTab templates={templates} campaigns={campaigns} setCampaigns={setCampaigns} />
      )}
      {tab === 'Sequences' && <SequencesTab />}
      {tab === 'Analytics' && <AnalyticsTab />}
    </div>
  );
}
