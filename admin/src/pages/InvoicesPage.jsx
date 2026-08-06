import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CheckCircle2, CreditCard, Loader2, Sparkles, ExternalLink, X } from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import {
  fetchInvoices,
  fetchLeads,
  fetchServices,
  createInvoice,
  recordPayment,
  createInvoiceCheckoutSession,
} from '../lib/api.js';
import { STATUS_LABELS, STATUS_TONE, PAYMENT_METHODS, METHOD_LABELS } from '../lib/invoiceStatus.js';

const EMPTY_LINE_ITEM = { serviceId: '', description: '', quantity: 1, unitPrice: '' };
const EMPTY_CREATE_FORM = {
  patientId: '',
  dealId: '',
  lineItems: [{ ...EMPTY_LINE_ITEM }],
  dueDate: '',
  notes: '',
};
const EMPTY_PAYMENT_FORM = { amountPaid: '', paymentMethod: PAYMENT_METHODS[0], notes: '' };

function isBlankLineItem(li) {
  return !li.description.trim() && li.unitPrice === '';
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [leads, setLeads] = useState([]);
  const [services, setServices] = useState([]);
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
  const [startingCheckout, setStartingCheckout] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const stripeReturnStatus = searchParams.get('stripe');

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchInvoices(), fetchLeads(), fetchServices()])
      .then(([invoicesData, leadsData, servicesData]) => {
        if (cancelled) return;
        setInvoices(invoicesData);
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

  // Coming back from Stripe Checkout: the webhook that actually marks the
  // invoice paid can lag a moment behind the redirect, so re-fetch after a
  // short delay rather than relying on what we loaded on mount.
  useEffect(() => {
    if (stripeReturnStatus !== 'success') return;
    const timer = setTimeout(() => {
      fetchInvoices()
        .then(setInvoices)
        .catch((err) => setError(err.message));
    }, 2000);
    return () => clearTimeout(timer);
  }, [stripeReturnStatus]);

  const readyToInvoice = useMemo(
    () => leads.filter((l) => l.procedureCompletedAt && !invoices.some((inv) => inv.dealId === l.id)),
    [leads, invoices]
  );

  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  // Builds pre-filled line items for a lead's "Create Invoice" shortcut,
  // preferring what the practitioner actually performed over what the
  // patient was originally interested in at intake (older leads created
  // before performedServices existed fall back to interestedServices).
  function lineItemsFromLead(lead) {
    const source = lead.performedServices?.length ? lead.performedServices : lead.interestedServices || [];
    if (source.length === 0) return [{ ...EMPTY_LINE_ITEM }];
    return source.map((s) => {
      const service = s.serviceId ? serviceById.get(s.serviceId) : null;
      return {
        serviceId: service?.id || '',
        description: s.serviceName,
        quantity: 1,
        unitPrice: service ? service.price : '',
      };
    });
  }

  // leads is sorted newest-first by the API, so the first lead seen per
  // patientId is that patient's most recent contact/intake info.
  const patientById = useMemo(() => {
    const seen = new Map();
    for (const lead of leads) {
      if (lead.patientId && !seen.has(lead.patientId)) seen.set(lead.patientId, lead);
    }
    return seen;
  }, [leads]);

  const uniquePatients = useMemo(
    () => Array.from(patientById, ([id, lead]) => ({ id, name: lead.name })),
    [patientById]
  );

  const selectedPatient = createForm.patientId ? patientById.get(createForm.patientId) : null;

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

  function updateLineItem(index, patch) {
    setCreateForm((f) => ({
      ...f,
      lineItems: f.lineItems.map((li, i) => (i === index ? { ...li, ...patch } : li)),
    }));
  }

  function addLineItem(item = { ...EMPTY_LINE_ITEM }) {
    setCreateForm((f) => ({
      // Drop any still-blank starter row so picking from the price list
      // doesn't leave an empty row dangling above the real ones.
      lineItems: [...f.lineItems.filter((li) => !isBlankLineItem(li)), item],
    }));
  }

  function removeLineItem(index) {
    setCreateForm((f) => ({
      ...f,
      lineItems: f.lineItems.length > 1 ? f.lineItems.filter((_, i) => i !== index) : f.lineItems,
    }));
  }

  const createFormTotal = useMemo(
    () =>
      createForm.lineItems.reduce(
        (sum, li) => sum + (Number(li.quantity) || 0) * (Number(li.unitPrice) || 0),
        0
      ),
    [createForm.lineItems]
  );

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const lineItems = createForm.lineItems
        .filter((li) => !isBlankLineItem(li))
        .map((li) => ({
          serviceId: li.serviceId || undefined,
          description: li.description,
          quantity: li.quantity,
          unitPrice: li.unitPrice,
        }));
      const invoice = await createInvoice({
        patientId: createForm.patientId,
        dealId: createForm.dealId || undefined,
        lineItems,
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

  async function handleStripeCheckout() {
    setPaymentError('');
    setStartingCheckout(true);
    try {
      const url = await createInvoiceCheckoutSession(payingInvoice.id);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setStartingCheckout(false);
    }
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
      {stripeReturnStatus === 'success' && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-sage-100 px-4 py-3 text-sm text-sage-700">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={15} /> Stripe checkout completed. The invoice will update once the webhook is
            processed (a few seconds).
          </span>
          <button onClick={() => setSearchParams({}, { replace: true })} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}
      {stripeReturnStatus === 'cancelled' && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-champagne-100 px-4 py-3 text-sm text-ink-600">
          <span>Stripe checkout was cancelled — no payment was made.</span>
          <button onClick={() => setSearchParams({}, { replace: true })} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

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
                  {(lead.performedServices?.length ? lead.performedServices : lead.interestedServices)
                    .map((s) => s.serviceName)
                    .join(', ') || 'Procedure completed'}
                </p>
                <button
                  onClick={() =>
                    openCreateModal({
                      patientId: lead.patientId || '',
                      dealId: lead.id,
                      lineItems: lineItemsFromLead(lead),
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

          {selectedPatient && (
            <div className="space-y-1.5 rounded-xl border border-champagne-200 bg-champagne-100/50 px-3.5 py-3 text-sm">
              <p className="text-ink-600">{selectedPatient.email || 'No email on file'}</p>
              <p className="text-ink-600">{selectedPatient.phone || 'No phone on file'}</p>
              {selectedPatient.interestedServices?.length > 0 && (
                <p className="text-ink-400">
                  Interested in: {selectedPatient.interestedServices.map((s) => s.serviceName).join(', ')}
                </p>
              )}
              {selectedPatient.notes && <p className="text-ink-400">Notes: {selectedPatient.notes}</p>}
            </div>
          )}

          {activeServices.length > 0 && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Add from Price List</label>
              <select
                value=""
                onChange={(e) => {
                  const service = activeServices.find((s) => s.id === e.target.value);
                  if (!service) return;
                  addLineItem({ serviceId: service.id, description: service.name, quantity: 1, unitPrice: service.price });
                }}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                <option value="" disabled>
                  Select a treatment to add a line…
                </option>
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — ${s.price.toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-sm font-medium text-ink-600">Line Items</label>
              <button
                type="button"
                onClick={() => addLineItem()}
                className="text-xs font-medium text-rosegold-700 hover:underline"
              >
                + Add custom line
              </button>
            </div>
            <div className="space-y-2">
              {createForm.lineItems.map((li, i) => (
                <div key={i} className="flex items-start gap-2">
                  <input
                    required
                    placeholder="Description"
                    value={li.description}
                    onChange={(e) => updateLineItem(i, { description: e.target.value })}
                    className="flex-1 rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    title="Quantity"
                    value={li.quantity}
                    onChange={(e) => updateLineItem(i, { quantity: e.target.value })}
                    className="w-16 rounded-xl border border-champagne-300 bg-white/70 px-2.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    title="Unit price ($)"
                    value={li.unitPrice}
                    onChange={(e) => updateLineItem(i, { unitPrice: e.target.value })}
                    className="w-24 rounded-xl border border-champagne-300 bg-white/70 px-2.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
                  />
                  <button
                    type="button"
                    onClick={() => removeLineItem(i)}
                    disabled={createForm.lineItems.length === 1}
                    className="rounded-xl border border-champagne-300 p-2.5 text-ink-400 transition hover:border-red-300 hover:text-red-600 disabled:opacity-40"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-right text-sm font-medium text-ink">
              Total: ${createFormTotal.toLocaleString()}
            </p>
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

            <button
              type="button"
              onClick={handleStripeCheckout}
              disabled={startingCheckout}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#635bff] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#524ae0] disabled:opacity-60"
            >
              {startingCheckout ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ExternalLink size={14} />
              )}
              {startingCheckout ? 'Starting checkout…' : 'Pay with Stripe (sandbox)'}
            </button>
            <p className="text-center text-xs text-ink-400">
              Opens a Stripe Checkout page in a new tab. The invoice updates automatically once payment completes.
            </p>

            <div className="flex items-center gap-3 text-xs text-ink-300">
              <div className="h-px flex-1 bg-champagne-200" />
              or record manually
              <div className="h-px flex-1 bg-champagne-200" />
            </div>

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
