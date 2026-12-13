import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import api, { errMsg, fieldErrors, fmtDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_LABEL } from '../components/ui';

const PASSWORD_OK = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p) && new TextEncoder().encode(p).length <= 72;

function Input({ id, label, error, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

function DetailsForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, department: user.department || '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const dirty = form.name.trim() !== user.name || form.department.trim() !== (user.department || '');

  async function onSubmit(e) {
    e.preventDefault();
    const n = form.name.trim();
    if (n.length < 2 || n.length > 80) return setErrors({ name: 'Name must be 2 to 80 characters' });
    setBusy(true);
    try {
      const { data } = await api.put('/users/me', { name: n, department: form.department.trim() });
      setUser((u) => ({ ...u, ...data.user }));
      setErrors({});
      toast.success('Profile saved');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card space-y-4 p-5">
      <h2 className="text-lg font-bold">Your details</h2>
      <Input id="name" label="Full name" autoComplete="name" value={form.name} error={errors.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Input id="department" label="Department (optional)" value={form.department} error={errors.department} maxLength={80}
        onChange={(e) => setForm({ ...form, department: e.target.value })} />
      <div>
        <p className="label">Email</p>
        <p className="text-sm text-muted">{user.email} · email cannot be changed</p>
      </div>
      <button type="submit" className="btn-primary" disabled={busy || !dirty}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save changes</button>
    </form>
  );
}

function PasswordForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const hasPassword = user.hasPassword !== false;
  const empty = { currentPassword: '', newPassword: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (hasPassword && !form.currentPassword) errs.currentPassword = 'Enter your current password';
    if (!PASSWORD_OK(form.newPassword)) errs.newPassword = '8 to 72 characters, with a letter and a number';
    if (form.confirm !== form.newPassword) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const { data } = await api.put('/users/me/password', { currentPassword: form.currentPassword || undefined, newPassword: form.newPassword });
      setForm(empty);
      setUser((u) => ({ ...u, hasPassword: true }));
      toast.success(data.message);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe); else toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card space-y-4 p-5">
      <div>
        <h2 className="text-lg font-bold">{hasPassword ? 'Change password' : 'Set a password'}</h2>
        {!hasPassword && <p className="mt-1 text-sm text-muted">You signed up with Google. Set a password to also sign in with your email.</p>}
      </div>
      {hasPassword && <Input id="currentPassword" label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />}
      <Input id="newPassword" label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
      <Input id="confirm" label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
      <p className="text-xs text-muted">At least 8 characters with a letter and a number. Other devices will be signed out.</p>
      <button type="submit" className="btn-dark" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{hasPassword ? 'Change password' : 'Set password'}</button>
    </form>
  );
}

export default function Profile() {
  const { user } = useAuth();
  return (
    <div>
      <h1 className="page-title">Profile</h1>
      <div className="card mt-6 flex flex-wrap items-center gap-4 p-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-hi font-display text-2xl font-bold text-navy">{user.name[0]?.toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted">Role</dt><dd className="font-semibold">{ROLE_LABEL[user.role]}</dd>
          <dt className="text-muted">Member since</dt><dd className="font-semibold">{fmtDate(user.createdAt)}</dd>
        </dl>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailsForm />
        <PasswordForm />
      </div>
    </div>
  );
}
