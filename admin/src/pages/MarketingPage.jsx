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
} from 'lucide-react';
import StatCard from '../components/ui/StatCard.jsx';
import Toggle from '../components/ui/Toggle.jsx';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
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
} from '../lib/api.js';
import { LEAD_STAGES, STAGE_LABELS } from '../lib/leadStages.js';

const TABS = ['Confirmation Email', 'Campaign Templates', 'Audience & Send', 'Analytics'];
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
// Tab 1: Confirmation Email (unchanged - the single per-workspace branding
// used on the patient booking confirmation, distinct from the campaign
// template library below).
// ---------------------------------------------------------------------------
function ConfirmationEmailEditor() {
  const [form, setForm] = useState({ logoText: '', bodyTemplate: '', ctaText: '', ctaColor: '#B76E79', ctaUrl: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchEmailTemplate()
      .then((template) => {
        if (!cancelled) setForm(template);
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

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const updated = await saveEmailTemplate(form);
      setForm(updated);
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="glass-card p-6 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Content</h3>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
          >
            {saved ? <Check size={15} /> : null}
            {saving ? 'Saving…' : saved ? 'Saved' : 'Save Template'}
          </button>
        </div>

        {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">{error}</p>}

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
      </div>

      <div className="lg:col-span-3">
        <p className="mb-3 text-sm font-semibold text-ink">Live Preview</p>
        <div className="glass-card mx-auto max-w-md overflow-hidden p-0">
          <div className="flex items-center justify-center gap-2 border-b border-champagne-200 bg-champagne-100/70 py-5">
            <ImageIcon size={16} className="text-rosegold-500" />
            <span className="font-serif text-lg font-semibold text-ink">{form.logoText}</span>
          </div>
          <div className="space-y-4 px-6 py-8 text-center">
            <p className="text-sm leading-relaxed text-ink-600">{form.bodyTemplate}</p>
            <button
              className="rounded-full px-6 py-2.5 text-sm font-medium text-white shadow-soft"
              style={{ backgroundColor: form.ctaColor }}
            >
              {form.ctaText}
            </button>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-ink-400">
          This is what patients see in their confirmation email.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 2: Campaign Templates - the reusable, named template library used by
// campaigns and the automated follow-up job.
// ---------------------------------------------------------------------------
const EMPTY_TEMPLATE_FORM = { name: '', subject: '', bodyHtml: '', category: 'campaign' };

function CampaignTemplatesTab({ templates, loading, error, onCreated, onUpdated }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TEMPLATE_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [toggleError, setToggleError] = useState('');

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_TEMPLATE_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(template) {
    setEditingId(template.id);
    setForm({ name: template.name, subject: template.subject, bodyHtml: template.bodyHtml, category: template.category });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        const updated = await updateCampaignTemplate(editingId, form);
        onUpdated(updated);
      } else {
        const created = await createCampaignTemplate(form);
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Template' : 'New Template'}>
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
// Tab 4: Analytics - top stat cards + patient email activity table.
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
      {tab === 'Analytics' && <AnalyticsTab />}
    </div>
  );
}
