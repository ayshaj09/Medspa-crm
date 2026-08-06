import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Mail,
  Phone,
  MessageSquare,
  FileText,
  StickyNote,
  Loader2,
  UserRound,
  CalendarClock,
  Check,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import { fetchLeads, fetchPractitioners, updateLead } from '../lib/api.js';
import { LEAD_STAGES, STAGE_LABELS, STAGE_TONE } from '../lib/leadStages.js';

function formatDateTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

// datetime-local inputs need "YYYY-MM-DDTHH:mm" in local time, not an ISO string.
function toDatetimeLocalValue(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState([]);
  const [practitioners, setPractitioners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [view, setView] = useState('table');
  const [showArchived, setShowArchived] = useState(false);
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [archivingId, setArchivingId] = useState(null);
  const [archiveError, setArchiveError] = useState('');

  const [scheduleInput, setScheduleInput] = useState('');
  const [savingAssign, setSavingAssign] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [assignError, setAssignError] = useState('');

  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  const [kanbanError, setKanbanError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchLeads(), fetchPractitioners()])
      .then(([leadsData, practitionersData]) => {
        if (cancelled) return;
        setLeads(leadsData);
        setPractitioners(practitionersData);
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
      setScheduleInput(toDatetimeLocalValue(activeLead.scheduledAt));
      setScheduleSaved(false);
      setAssignError('');
    }
  }, [activeLead?.id]);

  const archivedCount = useMemo(() => leads.filter((l) => l.isArchived).length, [leads]);

  const filtered = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        !search ||
        lead.name.toLowerCase().includes(search.toLowerCase()) ||
        lead.email.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'All' || lead.status === statusFilter;
      const matchesArchived = Boolean(lead.isArchived) === showArchived;
      return matchesSearch && matchesStatus && matchesArchived;
    });
  }, [leads, search, statusFilter, showArchived]);

  const grouped = useMemo(() => {
    return LEAD_STAGES.reduce((acc, stage) => {
      acc[stage] = filtered.filter((lead) => lead.status === stage);
      return acc;
    }, {});
  }, [filtered]);

  function applyLeadUpdate(updated) {
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function handleArchiveToggle(lead) {
    setArchivingId(lead.id);
    setArchiveError('');
    try {
      const updated = await updateLead(lead.id, { isArchived: !lead.isArchived });
      applyLeadUpdate(updated);
    } catch (err) {
      setArchiveError(err.message);
    } finally {
      setArchivingId(null);
    }
  }

  async function handleAssignChange(e) {
    const value = e.target.value;
    setSavingAssign(true);
    setAssignError('');
    try {
      const updated = await updateLead(activeLead.id, { assignedTo: value || null });
      applyLeadUpdate(updated);
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setSavingAssign(false);
    }
  }

  async function handleDropOnStage(stage) {
    const leadId = draggedLeadId;
    setDraggedLeadId(null);
    setDragOverStage(null);
    if (!leadId) return;

    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.status === stage) return;

    const previousStatus = lead.status;
    setKanbanError('');
    applyLeadUpdate({ ...lead, status: stage });

    try {
      const updated = await updateLead(leadId, { stage });
      applyLeadUpdate(updated);
    } catch (err) {
      applyLeadUpdate({ ...lead, status: previousStatus });
      setKanbanError(err.message);
    }
  }

  async function handleSaveSchedule() {
    if (!scheduleInput) return;
    setSavingSchedule(true);
    setAssignError('');
    try {
      const updated = await updateLead(activeLead.id, {
        scheduledAt: new Date(scheduleInput).toISOString(),
      });
      applyLeadUpdate(updated);
      setScheduleSaved(true);
      setTimeout(() => setScheduleSaved(false), 2000);
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setSavingSchedule(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full rounded-xl border border-champagne-300 bg-white/70 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm text-ink-600 outline-none focus:border-rosegold-500"
        >
          <option value="All">All</option>
          {LEAD_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {STAGE_LABELS[stage]}
            </option>
          ))}
        </select>

        <div className="flex rounded-xl border border-champagne-300 bg-white/70 p-1">
          <button
            onClick={() => setView('table')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              view === 'table' ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
            }`}
          >
            <List size={15} /> Table
          </button>
          <button
            onClick={() => setView('kanban')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              view === 'kanban' ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
            }`}
          >
            <LayoutGrid size={15} /> Kanban
          </button>
        </div>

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

      {archiveError && <p className="text-sm text-red-600">{archiveError}</p>}

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading leads…
        </div>
      )}

      {!loading && error && (
        <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>
      )}

      {!loading && !error && view === 'table' && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Assigned To</th>
                <th className="px-5 py-3 font-medium">Scheduled</th>
                <th className="px-5 py-3 font-medium">Created</th>
                <th className="px-5 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => setActiveLeadId(lead.id)}
                  className="cursor-pointer border-b border-champagne-100 transition hover:bg-champagne-100/50"
                >
                  <td className="px-5 py-3.5 font-medium text-ink">{lead.name}</td>
                  <td className="px-5 py-3.5 text-ink-600">{lead.email || '—'}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={STAGE_TONE[lead.status]}>{STAGE_LABELS[lead.status] || lead.status}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{lead.assignedTo?.name || '—'}</td>
                  <td className="px-5 py-3.5 text-ink-600">{formatDateTime(lead.scheduledAt) || '—'}</td>
                  <td className="px-5 py-3.5 text-ink-400">
                    {new Date(lead.createdAt).toLocaleDateString()}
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
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-ink-400">
                    {showArchived ? 'No archived leads.' : 'No leads match your filters yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && view === 'kanban' && (
        <div className="space-y-2">
          {kanbanError && <p className="text-sm text-red-600">{kanbanError}</p>}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {LEAD_STAGES.map((stage) => (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage((s) => (s === stage ? null : s))}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnStage(stage);
                }}
                className={`flex flex-col gap-3 rounded-2xl p-1.5 transition ${
                  dragOverStage === stage ? 'bg-rosegold-100/60 ring-2 ring-rosegold-300' : ''
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-semibold text-ink-600">{STAGE_LABELS[stage]}</h3>
                  <span className="text-xs text-ink-400">{grouped[stage].length}</span>
                </div>
                <div className="flex flex-col gap-3">
                  {grouped[stage].map((lead) => (
                    <div
                      key={lead.id}
                      role="button"
                      tabIndex={0}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        setDraggedLeadId(lead.id);
                      }}
                      onDragEnd={() => {
                        setDraggedLeadId(null);
                        setDragOverStage(null);
                      }}
                      onClick={() => setActiveLeadId(lead.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActiveLeadId(lead.id);
                      }}
                      className={`glass-card relative cursor-grab p-4 text-left transition hover:-translate-y-0.5 active:cursor-grabbing ${
                        draggedLeadId === lead.id ? 'opacity-40' : ''
                      }`}
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleArchiveToggle(lead);
                        }}
                        disabled={archivingId === lead.id}
                        title={lead.isArchived ? 'Unarchive' : 'Archive'}
                        className="absolute right-3 top-3 rounded-lg p-1 text-ink-300 transition hover:bg-champagne-100 hover:text-rosegold-700 disabled:opacity-60"
                      >
                        {lead.isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                      <p className="pr-6 font-medium text-ink">{lead.name}</p>
                      <p className="mt-0.5 text-xs text-ink-400">{lead.email || 'No email on file'}</p>
                      {lead.assignedTo && (
                        <p className="mt-2 flex items-center gap-1 text-xs text-rosegold-700">
                          <UserRound size={12} /> {lead.assignedTo.name}
                        </p>
                      )}
                      {lead.scheduledAt && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-sage-600">
                          <CalendarClock size={12} /> {formatDateTime(lead.scheduledAt)}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-ink-300">
                        {lead.source} · {new Date(lead.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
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
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <UserRound size={15} /> Assign Practitioner
              </h3>
              <select
                value={activeLead.assignedTo?.id || ''}
                onChange={handleAssignChange}
                disabled={savingAssign}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100 disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {practitioners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {practitioners.length === 0 && (
                <p className="mt-1.5 text-xs text-ink-400">
                  No practitioners found. Add one under User Management.
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <CalendarClock size={15} /> Scheduled Time
              </h3>
              <div className="flex gap-2">
                <input
                  type="datetime-local"
                  value={scheduleInput}
                  onChange={(e) => setScheduleInput(e.target.value)}
                  className="flex-1 rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                />
                <button
                  onClick={handleSaveSchedule}
                  disabled={savingSchedule || !scheduleInput}
                  className="flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
                >
                  {scheduleSaved ? <Check size={15} /> : null}
                  {savingSchedule ? 'Saving…' : scheduleSaved ? 'Saved' : 'Save'}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-ink-400">
                Saving sends the patient an updated confirmation email with this time.
              </p>
            </div>

            {assignError && <p className="text-sm text-red-600">{assignError}</p>}

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <MessageSquare size={15} /> Chat Log
              </h3>
              {activeLead.chatLog.length ? (
                <div className="space-y-2">
                  {activeLead.chatLog.map((msg, i) => (
                    <div key={i} className="rounded-xl bg-champagne-100 px-3.5 py-2.5 text-sm">
                      <p className="text-ink-600">{msg.text}</p>
                      <p className="mt-1 text-xs text-ink-300">
                        {msg.from === 'lead' ? activeLead.name : 'Concierge'} · {msg.at}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink-400">No chat history recorded for this lead.</p>
              )}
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
                <StickyNote size={15} /> Notes
              </h3>
              <p className="text-sm text-ink-600">{activeLead.notes || 'No notes added.'}</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
