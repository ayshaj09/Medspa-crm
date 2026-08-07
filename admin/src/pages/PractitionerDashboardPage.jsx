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
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import {
  API_BASE_URL,
  fetchLeads,
  fetchServices,
  updateLead,
  markProcedureComplete,
  uploadLeadImage,
  deleteLeadImage,
  fetchPractitioners,
  setPractitionerDutyStatus,
} from '../lib/api.js';
import { getUser } from '../lib/auth.js';
import { LEAD_STAGES, STAGE_LABELS, STAGE_TONE } from '../lib/leadStages.js';

function formatDateTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function PractitionerDashboardPage() {
  const [leads, setLeads] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archivingId, setArchivingId] = useState(null);

  const [savingStage, setSavingStage] = useState(false);
  const [procedureNotes, setProcedureNotes] = useState('');
  const [performedServiceIds, setPerformedServiceIds] = useState([]);
  const [savingProcedure, setSavingProcedure] = useState(false);
  const [procedureSaved, setProcedureSaved] = useState(false);
  const [actionError, setActionError] = useState('');

  const [imageType, setImageType] = useState('before');
  const [imageCaption, setImageCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const currentUser = getUser();
  const [dutyStatus, setDutyStatus] = useState('available');
  const [savingDuty, setSavingDuty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchLeads(), fetchServices()])
      .then(([leadsData, servicesData]) => {
        if (cancelled) return;
        setLeads(leadsData);
        setServices(servicesData);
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

  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;
    fetchPractitioners()
      .then((practitioners) => {
        if (cancelled) return;
        const self = practitioners.find((p) => p.id === currentUser.id);
        if (self) setDutyStatus(self.dutyStatus);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAvailabilityToggle() {
    if (!currentUser?.id || savingDuty) return;
    const next = dutyStatus === 'available' ? 'in_treatment' : 'available';
    setSavingDuty(true);
    setActionError('');
    try {
      const updated = await setPractitionerDutyStatus(currentUser.id, { dutyStatus: next });
      setDutyStatus(updated.dutyStatus);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingDuty(false);
    }
  }

  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);

  const archivedCount = useMemo(() => leads.filter((l) => l.isArchived).length, [leads]);
  const visibleLeads = useMemo(
    () => leads.filter((l) => Boolean(l.isArchived) === showArchived),
    [leads, showArchived]
  );

  const activeLead = useMemo(() => leads.find((l) => l.id === activeLeadId) || null, [leads, activeLeadId]);

  useEffect(() => {
    if (activeLead) {
      setProcedureNotes(activeLead.procedureNotes || '');
      setPerformedServiceIds((activeLead.performedServices || []).map((s) => s.serviceId).filter(Boolean));
      setProcedureSaved(false);
      setActionError('');
    }
  }, [activeLead?.id]);

  function togglePerformedService(serviceId) {
    setPerformedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  }

  function applyLeadUpdate(updated) {
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function handleArchiveToggle(lead) {
    setArchivingId(lead.id);
    setActionError('');
    try {
      const updated = await updateLead(lead.id, { isArchived: !lead.isArchived });
      applyLeadUpdate(updated);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setArchivingId(null);
    }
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
    if (performedServiceIds.length === 0) {
      setActionError('Select at least one procedure that was performed.');
      return;
    }
    setSavingProcedure(true);
    setActionError('');
    try {
      const updated = await markProcedureComplete(activeLead.id, {
        procedureNotes,
        performedServices: performedServiceIds,
      });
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
      <div className="flex items-center justify-between">
        <button
          onClick={handleAvailabilityToggle}
          disabled={savingDuty}
          title="Front desk sees this update automatically"
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${
            dutyStatus === 'available'
              ? 'border-sage-300 bg-sage-100 text-sage-700 hover:bg-sage-200'
              : 'border-rosegold-300 bg-rosegold-100 text-rosegold-700 hover:bg-rosegold-200'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${dutyStatus === 'available' ? 'bg-sage-500' : 'bg-rosegold-500'}`} />
          {savingDuty ? 'Updating…' : dutyStatus === 'available' ? 'Available' : 'Busy'}
        </button>

        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
            showArchived
              ? 'border-ink bg-ink text-white'
              : 'border-champagne-300 bg-white/70 text-ink-600 hover:bg-champagne-100'
          }`}
        >
          <Archive size={15} /> {showArchived ? 'Viewing Archived' : `Archived (${archivedCount})`}
        </button>
      </div>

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
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {visibleLeads.map((lead) => (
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
                  <td className="px-5 py-3.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleArchiveToggle(lead);
                      }}
                      disabled={archivingId === lead.id}
                      title={lead.isArchived ? 'Unarchive' : 'Archive'}
                      className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700 disabled:opacity-60"
                    >
                      {lead.isArchived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                    </button>
                  </td>
                </tr>
              ))}
              {visibleLeads.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-ink-400">
                    {showArchived ? 'No archived patients.' : 'No patients assigned to you yet.'}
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
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={STAGE_TONE[activeLead.status]}>{STAGE_LABELS[activeLead.status] || activeLead.status}</Badge>
                  {activeLead.isArchived && <Badge tone="neutral">Archived</Badge>}
                </div>
                <button
                  onClick={() => handleArchiveToggle(activeLead)}
                  disabled={archivingId === activeLead.id}
                  className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-3 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700 disabled:opacity-60"
                >
                  {activeLead.isArchived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                  {activeLead.isArchived ? 'Unarchive' : 'Archive'}
                </button>
              </div>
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
                <StickyNote size={15} /> Procedures Performed
              </h3>
              {activeServices.length > 0 ? (
                <div className="space-y-1.5 rounded-xl border border-champagne-300 bg-white/70 p-3">
                  {activeServices.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm text-ink-600">
                      <input
                        type="checkbox"
                        checked={performedServiceIds.includes(s.id)}
                        onChange={() => togglePerformedService(s.id)}
                        className="h-4 w-4 rounded border-champagne-300 text-rosegold-500 focus:ring-rosegold-200"
                      />
                      {s.name} <span className="text-xs text-ink-300">(${s.price.toLocaleString()})</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink-400">
                  No services set up yet — ask an admin to add some under Services.
                </p>
              )}
              <p className="mb-1.5 mt-3 text-sm font-medium text-ink-600">Notes</p>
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
                disabled={savingProcedure || performedServiceIds.length === 0}
                className="mt-2 flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
              >
                {procedureSaved ? <CheckCircle2 size={15} /> : null}
                {savingProcedure ? 'Saving…' : procedureSaved ? 'Saved — admin notified' : 'Mark Procedure Complete'}
              </button>
              <p className="mt-1.5 text-xs text-ink-400">
                Select at least one procedure. This notifies the clinic so they can create an invoice.
              </p>
            </div>

            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
