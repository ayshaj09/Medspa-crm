import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mail,
  Phone,
  FileText,
  StickyNote,
  Loader2,
  ImagePlus,
  Trash2,
  CheckCircle2,
  CalendarClock,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import { API_BASE_URL, fetchLeads, updateLead, markProcedureComplete, uploadLeadImage, deleteLeadImage } from '../lib/api.js';
import { LEAD_STAGES, STAGE_LABELS, STAGE_TONE } from '../lib/leadStages.js';

function formatDateTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function PractitionerDashboardPage() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeLeadId, setActiveLeadId] = useState(null);

  const [savingStage, setSavingStage] = useState(false);
  const [procedureNotes, setProcedureNotes] = useState('');
  const [savingProcedure, setSavingProcedure] = useState(false);
  const [procedureSaved, setProcedureSaved] = useState(false);
  const [actionError, setActionError] = useState('');

  const [imageType, setImageType] = useState('before');
  const [imageCaption, setImageCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetchLeads()
      .then((data) => {
        if (!cancelled) setLeads(data);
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

  const activeLead = useMemo(() => leads.find((l) => l.id === activeLeadId) || null, [leads, activeLeadId]);

  useEffect(() => {
    if (activeLead) {
      setProcedureNotes(activeLead.procedureNotes || '');
      setProcedureSaved(false);
      setActionError('');
    }
  }, [activeLead?.id]);

  function applyLeadUpdate(updated) {
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function handleStageChange(e) {
    setSavingStage(true);
    setActionError('');
    try {
      const updated = await updateLead(activeLead.id, { stage: e.target.value });
      applyLeadUpdate(updated);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingStage(false);
    }
  }

  async function handleMarkComplete() {
    setSavingProcedure(true);
    setActionError('');
    try {
      const updated = await markProcedureComplete(activeLead.id, procedureNotes);
      applyLeadUpdate(updated);
      setProcedureSaved(true);
      setTimeout(() => setProcedureSaved(false), 2500);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingProcedure(false);
    }
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setActionError('');
    try {
      const updated = await uploadLeadImage(activeLead.id, { file, type: imageType, caption: imageCaption });
      applyLeadUpdate(updated);
      setImageCaption('');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteImage(imageId) {
    setActionError('');
    try {
      const updated = await deleteLeadImage(activeLead.id, imageId);
      applyLeadUpdate(updated);
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading your patients…
        </div>
      )}

      {!loading && error && (
        <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>
      )}

      {!loading && !error && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-5 py-3 font-medium">Patient</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Scheduled</th>
                <th className="px-5 py-3 font-medium">Procedure</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => setActiveLeadId(lead.id)}
                  className="cursor-pointer border-b border-champagne-100 transition hover:bg-champagne-100/50"
                >
                  <td className="px-5 py-3.5 font-medium text-ink">{lead.name}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={STAGE_TONE[lead.status]}>{STAGE_LABELS[lead.status] || lead.status}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{formatDateTime(lead.scheduledAt) || '—'}</td>
                  <td className="px-5 py-3.5">
                    {lead.procedureCompletedAt ? (
                      <span className="flex items-center gap-1.5 text-xs text-sage-600">
                        <CheckCircle2 size={14} /> Done
                      </span>
                    ) : (
                      <span className="text-xs text-ink-400">Pending</span>
                    )}
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-ink-400">
                    No patients assigned to you yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Drawer open={!!activeLead} onClose={() => setActiveLeadId(null)} title={activeLead?.name || ''}>
        {activeLead && (
          <div className="space-y-6">
            <div>
              <Badge tone={STAGE_TONE[activeLead.status]}>{STAGE_LABELS[activeLead.status] || activeLead.status}</Badge>
              <div className="mt-3 space-y-1.5 text-sm text-ink-600">
                <p className="flex items-center gap-2">
                  <Mail size={14} className="text-ink-300" /> {activeLead.email || 'No email on file'}
                </p>
                <p className="flex items-center gap-2">
                  <Phone size={14} className="text-ink-300" /> {activeLead.phone || 'No phone on file'}
                </p>
                {activeLead.scheduledAt && (
                  <p className="flex items-center gap-2">
                    <CalendarClock size={14} className="text-ink-300" /> {formatDateTime(activeLead.scheduledAt)}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-ink">Status</h3>
              <select
                value={activeLead.status}
                onChange={handleStageChange}
                disabled={savingStage}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100 disabled:opacity-60"
              >
                {LEAD_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <FileText size={15} /> Intake Form
              </h3>
              {activeLead.intake ? (
                <dl className="space-y-1.5 text-sm">
                  {Object.entries(activeLead.intake).map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-4">
                      <dt className="capitalize text-ink-400">{key.replace(/([A-Z])/g, ' $1')}</dt>
                      <dd className="text-right text-ink-600">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-ink-400">Intake form not yet submitted.</p>
              )}
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <ImagePlus size={15} /> Before / After Photos
              </h3>

              {activeLead.beforeAfterImages.length > 0 && (
                <div className="mb-3 grid grid-cols-2 gap-3">
                  {activeLead.beforeAfterImages.map((img) => (
                    <div key={img.id} className="group relative overflow-hidden rounded-xl border border-champagne-200">
                      <img
                        src={`${API_BASE_URL}${img.url}`}
                        alt={img.caption || img.type}
                        className="h-32 w-full object-cover"
                      />
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/70 px-2 py-0.5 text-[10px] font-medium capitalize text-white">
                        {img.type}
                      </span>
                      <button
                        onClick={() => handleDeleteImage(img.id)}
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-red-600 opacity-0 transition group-hover:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                      {img.caption && (
                        <p className="truncate bg-white/90 px-2 py-1 text-[11px] text-ink-600">{img.caption}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-dashed border-champagne-300 p-3">
                <div className="flex gap-2">
                  <select
                    value={imageType}
                    onChange={(e) => setImageType(e.target.value)}
                    className="rounded-lg border border-champagne-300 bg-white/70 px-2.5 py-1.5 text-xs outline-none focus:border-rosegold-500"
                  >
                    <option value="before">Before</option>
                    <option value="after">After</option>
                  </select>
                  <input
                    value={imageCaption}
                    onChange={(e) => setImageCaption(e.target.value)}
                    placeholder="Caption (optional)"
                    className="flex-1 rounded-lg border border-champagne-300 bg-white/70 px-2.5 py-1.5 text-xs outline-none focus:border-rosegold-500"
                  />
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUpload}
                  disabled={uploading}
                  className="w-full text-xs text-ink-600 file:mr-2 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
                />
                {uploading && <p className="text-xs text-ink-400">Uploading…</p>}
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <StickyNote size={15} /> Procedure Notes
              </h3>
              <textarea
                rows={3}
                value={procedureNotes}
                onChange={(e) => setProcedureNotes(e.target.value)}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
              {activeLead.procedureCompletedAt && (
                <p className="mt-1.5 text-xs text-sage-600">
                  Marked complete on {formatDateTime(activeLead.procedureCompletedAt)}
                </p>
              )}
              <button
                onClick={handleMarkComplete}
                disabled={savingProcedure}
                className="mt-2 flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
              >
                {procedureSaved ? <CheckCircle2 size={15} /> : null}
                {savingProcedure ? 'Saving…' : procedureSaved ? 'Saved — admin notified' : 'Mark Procedure Complete'}
              </button>
              <p className="mt-1.5 text-xs text-ink-400">
                This notifies the clinic so they can create an invoice.
              </p>
            </div>

            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
