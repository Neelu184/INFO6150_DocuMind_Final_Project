import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import GoogleButton, { GOOGLE_ERRORS } from '../components/GoogleButton';
import { useAuth } from '../context/AuthContext';
import { errMsg, fieldErrors } from '../api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Client-side checks mirror the server rules so most mistakes are caught before a request.
function check({ email, password }) {
  const e = {};
  if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address';
  if (!password) e.password = 'Password is required';
  return e;
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [params] = useSearchParams();
  // A failed Google sign-in comes back as /login?error=<code>.
  const [formError, setFormError] = useState(() => GOOGLE_ERRORS[params.get('error')] || '');
  const [busy, setBusy] = useState(false);

  // Where to go after sign-in: the page that sent us here, or the dashboard.
  const next = location.state?.from?.pathname || '/dashboard';
  if (user) return <Navigate to={next} replace />;

  const set = (k) => (ev) => { setForm({ ...form, [k]: ev.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function onSubmit(ev) {
    ev.preventDefault();
    setFormError('');
    const e = check(form);
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(next, { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else setFormError(errMsg(err)); // 401 wrong credentials, 403 deactivated, 429 rate limited
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Welcome back to DocuMind." footer={<>New here? <Link to="/register" className="font-semibold text-brand hover:underline">Create an account</Link></>}>
      {formError && <div role="alert" className="mb-4 rounded-md border border-stamp-red/30 bg-red-50 px-3 py-2 text-sm text-stamp-red">{formError}</div>}
      <GoogleButton />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={set('email')}
            aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
          {errors.email && <p id="email-error" className="field-error">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" autoComplete="current-password" className="input" value={form.password} onChange={set('password')}
            aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} />
          {errors.password && <p id="password-error" className="field-error">{errors.password}</p>}
        </div>

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
