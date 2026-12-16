import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import GoogleButton from '../components/GoogleButton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errMsg, fieldErrors } from '../api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same password rules as the server (routes/auth.routes.js).
const RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'A letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
];

function check({ name, email, password, confirm }) {
  const e = {};
  const n = name.trim();
  if (n.length < 2 || n.length > 80) e.name = 'Name must be 2 to 80 characters';
  if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address';
  if (!RULES.every((r) => r.test(password))) e.password = 'Password does not meet the rules below';
  else if (new TextEncoder().encode(password).length > 72) e.password = 'Password must be at most 72 characters';
  if (confirm !== password) e.confirm = 'Passwords do not match';
  return e;
}

function Field({ id, label, error, hint, ...props }) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy} {...props} />
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
      {hint && <div id={`${id}-hint`}>{hint}</div>}
    </div>
  );
}

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const set = (k) => (ev) => { setForm({ ...form, [k]: ev.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function onSubmit(ev) {
    ev.preventDefault();
    setFormError('');
    const e = check(form);
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      const u = await register(form.name.trim(), form.email.trim(), form.password);
      toast.success(`Welcome to DocuMind, ${u.name}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else if (err?.response?.status === 409) setErrors({ email: errMsg(err) });
      else setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const rules = (
    <ul className="mt-2 space-y-1 text-xs" aria-label="Password rules">
      {RULES.map((r) => {
        const ok = r.test(form.password);
        return (
          <li key={r.label} className={`flex items-center gap-1.5 ${ok ? 'text-stamp-green' : 'text-muted'}`}>
            <Check className={`h-3.5 w-3.5 ${ok ? '' : 'opacity-30'}`} aria-hidden="true" />{r.label}<span className="sr-only">{ok ? ' (met)' : ' (not met)'}</span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <AuthShell title="Create your account" subtitle="New accounts start as employees. An administrator can change your role."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link></>}>
      <GoogleButton label="Sign up with Google" />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <div role="alert" className="rounded-md border border-stamp-red/30 bg-red-50 px-3 py-2 text-sm text-stamp-red">{formError}</div>}
        <Field id="name" label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint={rules} />
        <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
