import { useEffect, useState } from 'react';
import { Plus, ShieldCheck, Loader2 } from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Toggle from '../components/ui/Toggle.jsx';
import Modal from '../components/ui/Modal.jsx';
import { fetchUsers, createInternalUser, setUserActive } from '../lib/api.js';
import { getUser } from '../lib/auth.js';
import { USER_ROLES, ROLE_LABELS, ROLE_DESCRIPTIONS, ROLE_TONE, BRANCH_SUGGESTIONS } from '../lib/userRoles.js';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'practitioner', branch: '' };

export default function UsersPage() {
  const currentUser = getUser();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rowError, setRowError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchUsers()
      .then((data) => {
        if (!cancelled) setUsers(data);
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

  async function toggleActive(user) {
    setRowError('');
    try {
      const updated = await setUserActive(user.id, !user.isActive);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setRowError(err.message);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    setCreating(true);
    try {
      const user = await createInternalUser(form);
      setUsers((prev) => [...prev, user].sort((a, b) => a.name.localeCompare(b.name)));
      setForm(EMPTY_FORM);
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck size={15} className="text-rosegold-500" /> Roles Matrix
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {USER_ROLES.map((role) => (
            <div key={role} className="rounded-xl border border-champagne-200 bg-white/60 p-4">
              <Badge tone={ROLE_TONE[role]}>{ROLE_LABELS[role]}</Badge>
              <p className="mt-2.5 text-xs leading-relaxed text-ink-400">{ROLE_DESCRIPTIONS[role]}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Internal Users</h3>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-600"
        >
          <Plus size={16} /> Create New Internal User
        </button>
      </div>

      {rowError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{rowError}</p>}

      {loading && (
        <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
          <Loader2 size={16} className="animate-spin" /> Loading users…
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
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Branch</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-champagne-100 transition hover:bg-champagne-100/50">
                  <td className="px-5 py-3.5 font-medium text-ink">
                    {u.name}
                    {u.id === currentUser?.id && <span className="ml-1.5 text-xs text-ink-300">(you)</span>}
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{u.email}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABELS[u.role] || u.role}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{u.branch || '—'}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Toggle
                        checked={u.isActive}
                        onChange={() => toggleActive(u)}
                        label={`Toggle ${u.name}`}
                      />
                      <span className={u.isActive ? 'text-sage-600' : 'text-ink-400'}>
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-ink-400">
                    No internal users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New Internal User">
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600">{formError}</p>}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Email</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-600">Password</label>
            <input
              required
              type="password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
            <p className="mt-1 text-xs text-ink-400">At least 8 characters.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500"
              >
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink-600">Branch</label>
              <input
                list="branch-suggestions"
                value={form.branch}
                onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}
                placeholder="Main Clinic"
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm outline-none focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
              <datalist id="branch-suggestions">
                {BRANCH_SUGGESTIONS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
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
              disabled={creating}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
            >
              {creating ? 'Creating…' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
