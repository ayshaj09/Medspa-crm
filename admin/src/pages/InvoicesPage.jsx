import { useEffect, useMemo, useState } from 'react';
import { Plus, CheckCircle2, CreditCard, Loader2, Sparkles } from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import { fetchInvoices, fetchLeads, createInvoice, recordPayment } from '../lib/api.js';
import { STATUS_LABELS, STATUS_TONE, PAYMENT_METHODS, METHOD_LABELS } from '../lib/invoiceStatus.js';

const EMPTY_CREATE_FORM = { patientId: '', dealId: '', description: '', unitPrice: '', dueDate: '', notes: '' };
const EMPTY_PAYMENT_FORM = { amountPaid: '', paymentMethod: PAYMENT_METHODS[0], notes: '' };

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const [payingInvoice, setPayingInvoice] = useState(null);
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT_FORM);
  const [paymentError, setPaymentError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchInvoices(), fetchLeads()])
      .then(([invoicesData, leadsData]) => {
        if (cancelled) return;
        setInvoices(invoicesData);
        setLeads(leadsData);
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

  const readyToInvoice = useMemo(
    () => leads.filter((l) => l.procedureCompletedAt && !invoices.some((inv) => inv.dealId === l.id)),
    [leads, invoices]
  );

  const uniquePatients = useMemo(() => {
    const seen = new Map();
    for (const lead of leads) {
      if (lead.patientId && !seen.has(lead.patientId)) seen.set(lead.patientId, lead.name);
    }
    return Array.from(seen, ([id, name]) => ({ id, name }));
  }, [leads]);

  const filtered = useMemo(
    () => (statusFilter === 'All' ? invoices : invoices.filter((inv) => inv.status === statusFilter)),
    [invoices, statusFilter]
  );

  const totals = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        acc.total += inv.totalAmount;
        acc.collected += inv.amountPaid;
        if (inv.status === 'overdue') acc.overdue += inv.balanceDue;
        return acc;
      },
      { total: 0, collected: 0, overdue: 0 }
    );
  }, [invoices]);

  function openCreateModal(prefill = {}) {
    setCreateError('');
    setCreateForm({ ...EMPTY_CREATE_FORM, ...prefill });
    setCreateModalOpen(true);
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const invoice = await createInvoice({
        patientId: createForm.patientId,
        dealId: createForm.dealId || undefined,
        description: createForm.description,
        unitPrice: createForm.unitPrice,
        dueDate: createForm.dueDate || undefined,
        notes: createForm.notes,
      });
      setInvoices((prev) => [invoice, ...prev]);
      setCreateModalOpen(false);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function openPaymentModal(invoice) {
    setPaymentError('');
    setPaymentForm({ ...EMPTY_PAYMENT_FORM, amountPaid: invoice.balanceDue });
    setPayingInvoice(invoice);
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setPaymentError('');
    setPaying(true);
    try {
      const updated = await recordPayment(payingInvoice.id, paymentForm);
      setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
      setPayingInvoice(null);
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Total Billed</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-ink">${totals.total.toLocaleString()}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Collected</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-sage-600">${totals.collected.toLocaleString()}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Overdue</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-red-600">${totals.overdue.toLocaleString()}</p>
        </div>
      </div>

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading invoices…
        </div>
      )}

      {!loading && error && (
        <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>
      )}

      {!loading && !error && readyToInvoice.length > 0 && (
        <div className="glass-card p-6">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles size={15} className="text-rosegold-500" /> Ready to Invoice
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {readyToInvoice.map((lead) => (
              <div key={lead.id} className="rounded-xl border border-champagne-200 bg-white/60 p-4">
                <p className="font-medium text-ink">{lead.name}</p>
                <p className="mt-1 text-xs text-ink-400">
                  {lead.interestedServices.map((s) => s.serviceName).join(', ') || 'Procedure completed'}
                </p>
                <button
                  onClick={() =>
                    openCreateModal({
                      patientId: lead.patientId || '',
                      dealId: lead.id,
                      description: lead.interestedServices.map((s) => s.serviceName).join(', ') || 'Treatment',
                    })
                  }
                  className="mt-3 flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white transition hover:bg-ink-600"
                >
                  <Plus size={13} /> Create Invoice
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm text-ink-600 outline-none focus:border-rosegold-500"
            >
              <option value="All">All</option>
              {Object.keys(STATUS_LABELS).map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>

            <button
              onClick={() => openCreateModal()}
              className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
            >
              <Plus size={16} /> Create Manual Invoice
            </button>
          </div>

          <div className="glass-card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Patient</th>
                  <th className="px-5 py-3 font-medium">Service</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
                    <td className="px-5 py-3.5 font-medium text-ink">{inv.patientName}</td>
                    <td className="px-5 py-3.5 text-ink-600">{inv.service}</td>
                    <td className="px-5 py-3.5 text-ink-600">${inv.totalAmount.toLocaleString()}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone={STATUS_TONE[inv.status]}>{STATUS_LABELS[inv.status] || inv.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-ink-600">{METHOD_LABELS[inv.paymentMethod] || '—'}</td>
                    <td className="px-5 py-3.5">
                      {inv.balanceDue === 0 ? (
                        <span className="flex items-center gap-1.5 text-xs text-sage-600">
                          <CheckCircle2 size={14} /> Settled
                        </span>
                      ) : (
                        <button
                          onClick={() => openPaymentModal(inv)}
                          className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-3 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                        >
                          <CreditCard size={13} /> Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-ink-400">
                      No invoices yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Create Invoice">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{createError}</p>}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Patient</label>
            <select
              required
              value={createForm.patientId}
              onChange={(e) => setCreateForm((f) => ({ ...f, patientId: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              <option value="" disabled>
                Select a patient…
              </option>
              {uniquePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Treatment / Service</label>
            <input
              required
              value={createForm.description}
              onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Amount ($)</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={createForm.unitPrice}
                onChange={(e) => setCreateForm((f) => ({ ...f, unitPrice: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Due Date</label>
              <input
                type="date"
                value={createForm.dueDate}
                onChange={(e) => setCreateForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="rounded-xl border border-champagne-300 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-champagne-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
            >
              {creating ? 'Creating…' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!payingInvoice} onClose={() => setPayingInvoice(null)} title="Record Payment">
        {payingInvoice && (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            {paymentError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{paymentError}</p>}
            <p className="text-sm text-ink-600">
              Balance due: <span className="font-medium text-ink">${payingInvoice.balanceDue.toLocaleString()}</span>
            </p>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Amount ($)</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                max={payingInvoice.balanceDue}
                value={paymentForm.amountPaid}
                onChange={(e) => setPaymentForm((f) => ({ ...f, amountPaid: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Method</label>
              <select
                value={paymentForm.paymentMethod}
                onChange={(e) => setPaymentForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-xl border border-champagne-300 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-champagne-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying}
                className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
              >
                {paying ? 'Saving…' : 'Record Payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
