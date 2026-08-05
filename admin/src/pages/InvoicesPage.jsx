import { useMemo, useState } from 'react';
import { Plus, Send, CheckCircle2 } from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import { invoices as initialInvoices, INVOICE_STATUSES, PAYMENT_METHODS } from '../data/mockData.js';

const STATUS_TONE = {
  Paid: 'success',
  Unpaid: 'info',
  'Partially Paid': 'warning',
  Overdue: 'danger',
};

const EMPTY_FORM = { patientName: '', service: '', amount: '', method: PAYMENT_METHODS[0], status: 'Unpaid' };

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [sentLinkFor, setSentLinkFor] = useState(null);

  const filtered = useMemo(
    () => (statusFilter === 'All' ? invoices : invoices.filter((inv) => inv.status === statusFilter)),
    [invoices, statusFilter]
  );

  const totals = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        acc.total += inv.amount;
        if (inv.status === 'Paid') acc.paid += inv.amount;
        if (inv.status === 'Overdue') acc.overdue += inv.amount;
        return acc;
      },
      { total: 0, paid: 0, overdue: 0 }
    );
  }, [invoices]);

  function handleCreate(e) {
    e.preventDefault();
    const nextId = `INV-${3000 + invoices.length + 1}`;
    setInvoices((prev) => [
      {
        id: nextId,
        patientName: form.patientName,
        service: form.service,
        amount: Number(form.amount) || 0,
        status: form.status,
        method: form.method,
        issuedAt: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setForm(EMPTY_FORM);
    setModalOpen(false);
  }

  function handleSendLink(invoiceId) {
    setSentLinkFor(invoiceId);
    setTimeout(() => setSentLinkFor(null), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Total Billed</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-ink">${totals.total.toLocaleString()}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Collected</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-sage-600">${totals.paid.toLocaleString()}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-sm text-ink-400">Overdue</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-red-600">${totals.overdue.toLocaleString()}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm text-ink-600 outline-none focus:border-rosegold-500"
        >
          <option>All</option>
          {INVOICE_STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
        >
          <Plus size={16} /> Create Manual Invoice
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-champagne-200 bg-champagne-100/60 text-xs uppercase tracking-wide text-ink-400">
            <tr>
              <th className="px-5 py-3 font-medium">Invoice ID</th>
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
                <td className="px-5 py-3.5 font-medium text-ink">{inv.id}</td>
                <td className="px-5 py-3.5 text-ink-600">{inv.patientName}</td>
                <td className="px-5 py-3.5 text-ink-600">{inv.service}</td>
                <td className="px-5 py-3.5 text-ink-600">${inv.amount.toLocaleString()}</td>
                <td className="px-5 py-3.5">
                  <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
                </td>
                <td className="px-5 py-3.5 text-ink-600">{inv.method}</td>
                <td className="px-5 py-3.5">
                  {inv.status === 'Paid' ? (
                    <span className="flex items-center gap-1.5 text-xs text-sage-600">
                      <CheckCircle2 size={14} /> Settled
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSendLink(inv.id)}
                      className="flex items-center gap-1.5 rounded-lg border border-champagne-300 px-3 py-1.5 text-xs font-medium text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
                    >
                      <Send size={13} />
                      {sentLinkFor === inv.id ? 'Link Sent!' : 'Send Stripe Link'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Manual Invoice">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Patient Name</label>
            <input
              required
              value={form.patientName}
              onChange={(e) => setForm((f) => ({ ...f, patientName: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Treatment / Service</label>
            <input
              required
              value={form.service}
              onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))}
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
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
            >
              {INVOICE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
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
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600"
            >
              Create Invoice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
