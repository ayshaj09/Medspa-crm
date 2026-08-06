import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Plus,
  UserRound,
  DoorOpen,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Loader2,
  Stethoscope,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import {
  fetchTodaysSchedule,
  updateVisitStatus,
  registerWalkIn,
  updateLead,
  fetchPractitioners,
  setPractitionerDutyStatus,
  fetchServices,
} from '../lib/api.js';

const VISIT_STATUS_LABELS = {
  scheduled: 'Scheduled',
  checked_in: 'Checked In',
  in_treatment: 'In Treatment',
  completed: 'Completed',
  no_show: 'No Show',
};

const VISIT_STATUS_TONE = {
  scheduled: 'neutral',
  checked_in: 'info',
  in_treatment: 'warning',
  completed: 'success',
  no_show: 'danger',
};

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'checked_in', label: 'Checked-In' },
  { key: 'in_treatment', label: 'In-Treatment' },
  { key: 'completed', label: 'Completed' },
  { key: 'no_show', label: 'No-Show' },
];

const DUTY_STATUS_LABELS = {
  available: 'Available',
  in_treatment: 'In Treatment',
  on_break: 'On Break',
};

const DUTY_STATUS_TONE = {
  available: 'success',
  in_treatment: 'warning',
  on_break: 'neutral',
};

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const EMPTY_WALK_IN_FORM = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  dob: '',
  requestedService: '',
  assignedTo: '',
};

// ---------------------------------------------------------------------------
export default function FrontDeskPortal() {
  const [schedule, setSchedule] = useState([]);
  const [practitioners, setPractitioners] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [filter, setFilter] = useState('all');
  const [now, setNow] = useState(new Date());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [walkInForm, setWalkInForm] = useState(EMPTY_WALK_IN_FORM);
  const [walkInError, setWalkInError] = useState('');
  const [savingWalkIn, setSavingWalkIn] = useState(false);

  const [savingId, setSavingId] = useState(null);
  const [reassigningId, setReassigningId] = useState(null);
  const [savingDutyId, setSavingDutyId] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  function load() {
    setLoading(true);
    Promise.all([fetchTodaysSchedule(), fetchPractitioners(), fetchServices()])
      .then(([scheduleData, practitionersData, servicesData]) => {
        setSchedule(scheduleData);
        setPractitioners(practitionersData);
        setServices(servicesData.filter((s) => s.isActive));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'all') return schedule;
    return schedule.filter((lead) => lead.visitStatus === filter);
  }, [schedule, filter]);

  const practitionerById = useMemo(() => new Map(practitioners.map((p) => [p.id, p])), [practitioners]);

  function applyLeadUpdate(updated) {
    setSchedule((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function handleVisitStatusChange(lead, visitStatus) {
    setActionError('');
    setSavingId(lead.id);
    try {
      const updated = await updateVisitStatus(lead.id, visitStatus);
      applyLeadUpdate(updated);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  async function handleReassign(lead, practitionerId) {
    setActionError('');
    setReassigningId(lead.id);
    try {
      const updated = await updateLead(lead.id, { assignedTo: practitionerId || null });
      applyLeadUpdate(updated);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setReassigningId(null);
    }
  }

  async function handleDutyChange(practitioner, patch) {
    setSavingDutyId(practitioner.id);
    try {
      const updated = await setPractitionerDutyStatus(practitioner.id, patch);
      setPractitioners((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingDutyId(null);
    }
  }

  function openWalkInDrawer() {
    setWalkInForm(EMPTY_WALK_IN_FORM);
    setWalkInError('');
    setDrawerOpen(true);
  }

  async function handleWalkInSubmit(e) {
    e.preventDefault();
    setWalkInError('');
    setSavingWalkIn(true);
    try {
      const lead = await registerWalkIn(walkInForm);
      setSchedule((prev) => [lead, ...prev]);
      setDrawerOpen(false);
    } catch (err) {
      setWalkInError(err.message);
    } finally {
      setSavingWalkIn(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">Front Desk</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-400">
            <Clock size={14} />
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} ·{' '}
            {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
          </p>
        </div>
        <button
          onClick={openWalkInDrawer}
          className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
        >
          <Plus size={16} /> Register Walk-In
        </button>
      </div>

      {actionError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{actionError}</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        {/* Daily schedule / check-in panel */}
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 rounded-xl border border-champagne-300 bg-white/70 p-1 w-fit">
            {FILTER_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setFilter(t.key)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  filter === t.key ? 'bg-ink text-white' : 'text-ink-600 hover:bg-champagne-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading && (
            <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
              <Loader2 size={16} className="animate-spin" /> Loading today's schedule…
            </div>
          )}
          {!loading && error && <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>}

          {!loading && !error && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filtered.map((lead) => {
                const doctor = lead.assignedTo ? practitionerById.get(lead.assignedTo.id) : null;
                const serviceNames =
                  (lead.performedServices?.length ? lead.performedServices : lead.interestedServices)
                    .map((s) => s.serviceName)
                    .join(', ') || 'General visit';

                return (
                  <div key={lead.id} className="glass-card space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-ink">{lead.name}</p>
                        <p className="text-xs text-ink-400">{serviceNames}</p>
                      </div>
                      <Badge tone={VISIT_STATUS_TONE[lead.visitStatus]}>{VISIT_STATUS_LABELS[lead.visitStatus]}</Badge>
                    </div>

                    <div className="space-y-1 text-xs text-ink-500">
                      <p className="flex items-center gap-1.5">
                        <Clock size={12} className="text-ink-300" /> {formatTime(lead.scheduledAt)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <DoorOpen size={12} className="text-ink-300" />
                        {doctor?.assignedRoom || 'No room assigned'}
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-300">
                        Doctor
                      </label>
                      <select
                        value={lead.assignedTo?.id || ''}
                        onChange={(e) => handleReassign(lead, e.target.value)}
                        disabled={reassigningId === lead.id}
                        className="w-full rounded-lg border border-champagne-300 bg-white/70 px-2.5 py-1.5 text-xs outline-none focus:border-rosegold-500 disabled:opacity-60"
                      >
                        <option value="">Unassigned</option>
                        {practitioners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {lead.visitStatus === 'scheduled' && (
                        <button
                          onClick={() => handleVisitStatusChange(lead, 'checked_in')}
                          disabled={savingId === lead.id}
                          className="flex items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
                        >
                          <CheckCircle2 size={12} /> Check-In
                        </button>
                      )}
                      {lead.visitStatus === 'checked_in' && (
                        <>
                          <button
                            onClick={() => handleVisitStatusChange(lead, 'in_treatment')}
                            disabled={savingId === lead.id}
                            className="flex items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
                          >
                            <PlayCircle size={12} /> Start Treatment
                          </button>
                          <button
                            onClick={() => handleVisitStatusChange(lead, 'no_show')}
                            disabled={savingId === lead.id}
                            className="flex items-center gap-1 rounded-lg border border-champagne-300 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                          >
                            <XCircle size={12} /> No-Show
                          </button>
                        </>
                      )}
                      {lead.visitStatus === 'in_treatment' && (
                        <button
                          onClick={() => handleVisitStatusChange(lead, 'completed')}
                          disabled={savingId === lead.id}
                          className="flex items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
                        >
                          <CheckCircle2 size={12} /> Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <div className="glass-card col-span-full px-5 py-8 text-center text-sm text-ink-400">
                  No patients in this view.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Doctor & Room Matrix */}
        <div className="glass-card h-fit p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <Stethoscope size={15} className="text-rosegold-500" /> Doctor &amp; Room Matrix
          </h3>
          <div className="space-y-3">
            {practitioners.map((p) => (
              <div key={p.id} className="rounded-xl border border-champagne-200 bg-white/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                    <UserRound size={13} className="text-ink-300" /> {p.name}
                  </p>
                  <Badge tone={DUTY_STATUS_TONE[p.dutyStatus]}>{DUTY_STATUS_LABELS[p.dutyStatus]}</Badge>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <select
                    value={p.dutyStatus}
                    onChange={(e) => handleDutyChange(p, { dutyStatus: e.target.value })}
                    disabled={savingDutyId === p.id}
                    className="rounded-lg border border-champagne-300 bg-white/70 px-2 py-1.5 text-xs outline-none focus:border-rosegold-500 disabled:opacity-60"
                  >
                    {Object.keys(DUTY_STATUS_LABELS).map((s) => (
                      <option key={s} value={s}>
                        {DUTY_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <input
                    defaultValue={p.assignedRoom}
                    placeholder="Room"
                    onBlur={(e) => {
                      if (e.target.value !== p.assignedRoom) handleDutyChange(p, { assignedRoom: e.target.value });
                    }}
                    className="rounded-lg border border-champagne-300 bg-white/70 px-2 py-1.5 text-xs outline-none focus:border-rosegold-500"
                  />
                </div>
              </div>
            ))}
            {practitioners.length === 0 && (
              <p className="text-sm text-ink-400">No practitioners on file yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Walk-in intake slide-over */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Register Walk-In">
        <form onSubmit={handleWalkInSubmit} className="space-y-4">
          {walkInError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{walkInError}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">First Name</label>
              <input
                required
                value={walkInForm.firstName}
                onChange={(e) => setWalkInForm((f) => ({ ...f, firstName: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Last Name</label>
              <input
                required
                value={walkInForm.lastName}
                onChange={(e) => setWalkInForm((f) => ({ ...f, lastName: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Phone</label>
              <input
                value={walkInForm.phone}
                onChange={(e) => setWalkInForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Email</label>
              <input
                type="email"
                value={walkInForm.email}
                onChange={(e) => setWalkInForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-ink-400">Either phone or email is required.</p>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Date of Birth</label>
            <input
              type="date"
              value={walkInForm.dob}
              onChange={(e) => setWalkInForm((f) => ({ ...f, dob: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Requested Service</label>
            <select
              value={walkInForm.requestedService}
              onChange={(e) => setWalkInForm((f) => ({ ...f, requestedService: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              <option value="">None specified</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Assign Doctor</label>
            <select
              value={walkInForm.assignedTo}
              onChange={(e) => setWalkInForm((f) => ({ ...f, assignedTo: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              <option value="">Unassigned (admin review)</option>
              {practitioners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {DUTY_STATUS_LABELS[p.dutyStatus]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-xl border border-champagne-300 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-champagne-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingWalkIn}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
            >
              {savingWalkIn ? 'Registering…' : 'Register Walk-In'}
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
