import { useCallback, useEffect, useState } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import api, { errMsg, fieldErrors, fmtDate, fmtDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Empty, ErrorBox, Modal, Pagination, ROLE_LABEL, Spinner } from '../components/ui';

const ROLES = ['employee', 'manager', 'admin'];
const ROLE_CLS = { admin: 'bg-navy text-white', manager: 'bg-brand-soft text-brand-dark', employee: 'bg-paper text-navy' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_OK = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p) && new TextEncoder().encode(p).length <= 72;

const RoleBadge = ({ role }) => <span className={`rounded px-2 py-0.5 text-xs font-semibold ${ROLE_CLS[role]}`}>{ROLE_LABEL[role]}</span>;
const StatusDot = ({ active }) => (
  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${active ? 'text-stamp-green' : 'text-stamp-red'}`}>
    <span className={`h-2 w-2 rounded-full ${active ? 'bg-stamp-green' : 'bg-stamp-red'}`} />{active ? 'Active' : 'Deactivated'}
  </span>
);

// Create (user = null) or edit form, shown in a modal.
function UserForm({ user, isSelf, onSaved, onCancel }) {
  const toast = useToast();
  const editing = !!user;
  const [form, setForm] = useState({
    name: user?.name || '', email: user?.email || '', role: user?.role || 'employee',
    department: user?.department || '', isActive: user?.isActive ?? true, password: '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    const name = form.name.trim();
    if (name.length < 2 || name.length > 80) errs.name = 'Name must be 2 to 80 characters';
    if (!editing && !EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if ((!editing || form.password) && !PASSWORD_OK(form.password)) errs.password = '8 to 72 characters, with a letter and a number';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const payload = { name, role: form.role, department: form.department.trim() };
    if (form.password) payload.password = form.password;
    setBusy(true);
    try {
      const { data } = editing
        ? await api.put(`/users/${user._id}`, { ...payload, isActive: form.isActive })
        : await api.post('/users', { ...payload, email: form.email.trim() });
      toast.success(editing ? `Saved ${data.user.name}` : `Created ${data.user.name}`);
      onSaved(data.user);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else if (err?.response?.status === 409 && !editing) setErrors({ email: errMsg(err) });
      else toast.error(errMsg(err)); // e.g. 409 last active admin
    } finally {
      setBusy(false);
    }
  }

  const field = (id, label, input) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {input}
      {errors[id] && <p id={`${id}-error`} className="field-error">{errors[id]}</p>}
    </div>
  );
  const aria = (id) => ({ id, 'aria-invalid': !!errors[id], 'aria-describedby': errors[id] ? `${id}-error` : undefined });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {field('name', 'Full name', <input className="input" {...aria('name')} value={form.name} onChange={set('name')} />)}
      {editing
        ? <div><p className="label">Email</p><p className="text-sm text-muted">{user.email}</p></div>
        : field('email', 'Email', <input className="input" type="email" {...aria('email')} value={form.email} onChange={set('email')} />)}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('role', 'Role', (
          <select className="input" {...aria('role')} value={form.role} onChange={set('role')}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        ))}
        {field('department', 'Department', <input className="input" {...aria('department')} maxLength={80} value={form.department} onChange={set('department')} />)}
      </div>
      {field('password', editing ? 'Reset password (leave blank to keep)' : 'Temporary password',
        <input className="input" type="password" autoComplete="new-password" {...aria('password')} value={form.password} onChange={set('password')} />)}
      {editing && (
        <label className={`flex items-start gap-3 rounded-md border border-line p-3 text-sm ${isSelf ? 'opacity-60' : ''}`}>
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.isActive} onChange={set('isActive')} disabled={isSelf} />
          <span><span className="font-semibold">Account active</span><br /><span className="text-muted">{isSelf ? 'You cannot deactivate your own account.' : 'Deactivated users are signed out at once and cannot sign in.'}</span></span>
        </label>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{editing ? 'Save' : 'Create user'}</button>
      </div>
    </form>
  );
}

function DeleteDialog({ user, onDeleted, onCancel }) {
  const toast = useToast();
  const [docs, setDocs] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/users/${user._id}`).then(({ data }) => setDocs(data.documentCount)).catch(() => setDocs('?')); }, [user._id]);

  async function remove() {
    setBusy(true);
    try {
      const { data } = await api.delete(`/users/${user._id}`);
      toast.success(data.message);
      onDeleted();
    } catch (err) {
      toast.error(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <p>Delete <strong>{user.name}</strong> ({user.email})?</p>
      <p className="rounded-md bg-red-50 p-3 text-stamp-red">
        This also deletes {docs === null ? '…' : <strong>{docs} document{docs === 1 ? '' : 's'}</strong>} they own, the stored files and their chats. It cannot be undone. To keep their documents, deactivate the account instead.
      </p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn-danger" onClick={remove} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Delete user</button>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // { type: 'create' | 'edit' | 'delete', user }

  // Wait 300 ms after typing stops before searching.
  useEffect(() => { const t = setTimeout(() => { setSearch(q.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data: d } = await api.get('/users', { params: { q: search || undefined, role: role || undefined, page, limit: 10 } });
      setData(d);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [search, role, page]);
  useEffect(() => { load(); }, [load]);

  const close = () => setModal(null);
  const saved = () => { close(); load(); };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="mt-1 text-sm text-muted">Create accounts, change roles and deactivate people who have left.</p>
        </div>
        <button className="btn-primary" onClick={() => setModal({ type: 'create' })}><Plus className="h-4 w-4" />New user</button>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input className="input pl-9" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">Filter by role</span>
          <select className="input sm:w-44" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-4">
        {error ? <ErrorBox message={error} onRetry={load} />
          : !data ? <Spinner />
          : !data.users.length ? <Empty icon={Users} title="No users found">Try a different search or role.</Empty>
          : (
            <>
              <p className="mb-2 text-xs text-muted">{data.total} user{data.total === 1 ? '' : 's'}</p>
              {/* Table on wide screens, cards on phones */}
              <div className="card hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="whitespace-nowrap border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
                    <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="hidden px-4 py-3 xl:table-cell">Department</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last sign-in</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.users.map((u) => (
                      <tr key={u._id} className={u.isActive ? '' : 'bg-paper/60'}>
                        <td className="px-4 py-3"><p className="font-semibold">{u.name}{u._id === me._id && <span className="ml-2 text-xs font-normal text-muted">(you)</span>}</p><p className="text-xs text-muted">{u.email}</p></td>
                        <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                        <td className="hidden px-4 py-3 text-muted xl:table-cell">{u.department || "—"}</td>
                        <td className="px-4 py-3"><StatusDot active={u.isActive} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'edit', user: u })} aria-label={`Edit ${u.name}`}><Pencil className="h-3.5 w-3.5" />Edit</button>
                            {u._id !== me._id && <button className="btn-danger btn-sm" onClick={() => setModal({ type: 'delete', user: u })} aria-label={`Delete ${u.name}`}><Trash2 className="h-3.5 w-3.5" /></button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 md:hidden">
                {data.users.map((u) => (
                  <li key={u._id} className="card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><p className="truncate font-semibold">{u.name}{u._id === me._id && ' (you)'}</p><p className="truncate text-xs text-muted">{u.email}</p></div>
                      <RoleBadge role={u.role} />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <StatusDot active={u.isActive} /><span className="text-muted">Joined {fmtDate(u.createdAt)}</span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button className="btn-ghost btn-sm flex-1" onClick={() => setModal({ type: 'edit', user: u })}><Pencil className="h-3.5 w-3.5" />Edit</button>
                      {u._id !== me._id && <button className="btn-danger btn-sm" onClick={() => setModal({ type: 'delete', user: u })} aria-label={`Delete ${u.name}`}><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} pages={data.pages} onChange={setPage} />
            </>
          )}
      </div>

      <Modal open={modal?.type === 'create' || modal?.type === 'edit'} onClose={close} title={modal?.type === 'edit' ? `Edit ${modal.user.name}` : 'New user'}>
        {modal && modal.type !== 'delete' && <UserForm key={modal.user?._id || 'new'} user={modal.user} isSelf={modal.user?._id === me._id} onSaved={saved} onCancel={close} />}
      </Modal>
      <Modal open={modal?.type === 'delete'} onClose={close} title="Delete user">
        {modal?.type === 'delete' && <DeleteDialog user={modal.user} onDeleted={saved} onCancel={close} />}
      </Modal>
    </div>
  );
}
