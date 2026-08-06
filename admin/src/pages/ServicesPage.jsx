import { useEffect, useMemo, useState } from 'react';
import { Plus, Sparkles, Loader2, Pencil, Clock } from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Toggle from '../components/ui/Toggle.jsx';
import Modal from '../components/ui/Modal.jsx';
import { fetchServices, createService, updateService, setServiceActive } from '../lib/api.js';
import { getUser } from '../lib/auth.js';

const EMPTY_FORM = {
  serviceName: '',
  category: '',
  durationMinutes: '',
  price: '',
  description: '',
  requiresConsultation: false,
};

export default function ServicesPage() {
  const canManage = ['owner', 'admin'].includes(getUser()?.role);

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rowError, setRowError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchServices()
      .then((data) => {
        if (!cancelled) setServices(data);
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

  const categorySuggestions = useMemo(() => {
    const seen = new Set(services.map((s) => s.category).filter(Boolean));
    return Array.from(seen).sort();
  }, [services]);

  function openCreateModal() {
    setFormError('');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(service) {
    setFormError('');
    setEditingId(service.id);
    setForm({
      serviceName: service.name,
      category: service.category || '',
      durationMinutes: service.durationMinutes,
      price: service.price,
      description: service.description || '',
      requiresConsultation: service.requiresConsultation,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        const updated = await updateService(editingId, form);
        setServices((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      } else {
        const created = await createService(form);
        setServices((prev) =>
          [...prev, created].sort(
            (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
          )
        );
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(service) {
    setRowError('');
    try {
      const updated = await setServiceActive(service.id, !service.isActive);
      setServices((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setRowError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles size={15} className="text-rosegold-500" /> Service Price List
          </h3>
          <p className="mt-1 text-xs text-ink-400">
            Shown to patients in the booking widget and used to price invoices.
          </p>
        </div>
        {canManage && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
          >
            <Plus size={16} /> Add Service
          </button>
        )}
      </div>

      {rowError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{rowError}</p>}

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading services…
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
                <th className="px-5 py-3 font-medium">Service</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">Price</th>
                <th className="px-5 py-3 font-medium">Status</th>
                {canManage && <th className="px-5 py-3 font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
                  <td className="px-5 py-3.5 font-medium text-ink">
                    {s.name}
                    {s.requiresConsultation && (
                      <span className="ml-1.5 text-xs font-normal text-ink-300">(consult required)</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge tone="info">{s.category}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">
                    <span className="flex items-center gap-1.5">
                      <Clock size={13} className="text-ink-300" /> {s.durationMinutes} min
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">${s.price.toLocaleString()}</td>
                  <td className="px-5 py-3.5">
                    {canManage ? (
                      <div className="flex items-center gap-2.5">
                        <Toggle checked={s.isActive} onChange={() => toggleActive(s)} label={`Toggle ${s.name}`} />
                        <span className={s.isActive ? 'text-sage-600' : 'text-ink-400'}>
                          {s.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                    ) : (
                      <span className={s.isActive ? 'text-sage-600' : 'text-ink-400'}>
                        {s.isActive ? 'Active' : 'Hidden'}
                      </span>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => openEditModal(s)}
                        className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-3 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {services.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 6 : 5} className="px-5 py-8 text-center text-ink-400">
                    No services yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Service' : 'Add Service'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{formError}</p>}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Service Name</label>
            <input
              required
              value={form.serviceName}
              onChange={(e) => setForm((f) => ({ ...f, serviceName: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Category</label>
              <input
                list="category-suggestions"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="General"
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
              <datalist id="category-suggestions">
                {categorySuggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Duration (minutes)</label>
              <input
                required
                type="number"
                min="5"
                step="5"
                value={form.durationMinutes}
                onChange={(e) => setForm((f) => ({ ...f, durationMinutes: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Price ($)</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={form.requiresConsultation}
              onChange={(e) => setForm((f) => ({ ...f, requiresConsultation: e.target.checked }))}
              className="h-4 w-4 rounded border-champagne-300 text-rosegold-500 focus:ring-rosegold-200"
            />
            Requires a consultation before booking
          </label>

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
              {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Service'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
