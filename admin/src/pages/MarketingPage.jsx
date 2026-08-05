import { useEffect, useState } from 'react';
import { Send, MailOpen, MousePointerClick, AlertTriangle, Image as ImageIcon, Loader2, Check } from 'lucide-react';
import StatCard from '../components/ui/StatCard.jsx';
import Toggle from '../components/ui/Toggle.jsx';
import { fetchEmailTemplate, saveEmailTemplate } from '../lib/api.js';
import { emailMetrics, hardBouncedEmails, campaigns as initialCampaigns } from '../data/mockData.js';

const TABS = ['Template Editor', 'Analytics & Deliverability', 'Campaign Builder'];
const PLACEHOLDER_TAGS = ['{{patient_name}}', '{{clinic_name}}', '{{appointment_date}}'];

function TemplateEditor() {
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

function Analytics() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sent" value={emailMetrics.sent.toLocaleString()} icon={Send} />
        <StatCard label="Opened" value={emailMetrics.opened.toLocaleString()} icon={MailOpen} tone="sage" />
        <StatCard label="Clicked" value={emailMetrics.clicked.toLocaleString()} icon={MousePointerClick} tone="sage" />
        <StatCard label="Bounced Rate" value={`${emailMetrics.bouncedRate}%`} icon={AlertTriangle} tone="danger" />
      </div>

      <div className="glass-card p-6">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <AlertTriangle size={15} className="text-red-500" /> Hard-Bounced Addresses
        </h3>
        <ul className="divide-y divide-champagne-200">
          {hardBouncedEmails.map((email) => (
            <li key={email} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-ink-600">{email}</span>
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                Hard Bounce
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CampaignBuilder() {
  const [campaigns, setCampaigns] = useState(initialCampaigns);

  function toggleCampaign(id) {
    setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
  }

  return (
    <div className="glass-card overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
          <tr>
            <th className="px-5 py-3 font-medium">Sequence</th>
            <th className="px-5 py-3 font-medium">Trigger</th>
            <th className="px-5 py-3 font-medium">Sent</th>
            <th className="px-5 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <tr key={c.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
              <td className="px-5 py-3.5 font-medium text-ink">{c.name}</td>
              <td className="px-5 py-3.5 text-ink-600">{c.trigger}</td>
              <td className="px-5 py-3.5 text-ink-600">{c.sent}</td>
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Toggle checked={c.active} onChange={() => toggleCampaign(c.id)} label={`Toggle ${c.name}`} />
                  <span className={c.active ? 'text-sage-600' : 'text-ink-400'}>
                    {c.active ? 'Active' : 'Paused'}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MarketingPage() {
  const [tab, setTab] = useState(TABS[0]);

  return (
    <div className="space-y-6">
      <div className="flex gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1 w-fit">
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

      {tab === 'Template Editor' && <TemplateEditor />}
      {tab === 'Analytics & Deliverability' && <Analytics />}
      {tab === 'Campaign Builder' && <CampaignBuilder />}
    </div>
  );
}
