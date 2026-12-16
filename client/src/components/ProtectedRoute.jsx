import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Empty, ROLE_LABEL, Spinner } from './ui';

/**
 * Route guard used in App.jsx.
 *   <Route element={<ProtectedRoute />}>                      signed-in users only
 *   <Route element={<ProtectedRoute roles={['admin']} />}>    signed-in admins only
 * This only hides screens; the API enforces the same rules with requireAuth / requireRole.
 */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Wait for GET /auth/me before deciding, so a reload does not bounce a signed-in user to /login.
  if (loading) return <Spinner label="Checking your session…" />;

  // Remember where they were going; Login sends them back there after signing in.
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  if (roles && !roles.includes(user.role)) {
    const allowed = roles.map((r) => ROLE_LABEL[r] || r).join(' or ');
    return (
      <Empty icon={ShieldAlert} title="You don't have access to this page">
        <p>This page is for {allowed} accounts. You are signed in as {ROLE_LABEL[user.role] || user.role}.</p>
        <Link to="/dashboard" className="btn-primary mt-4">Back to dashboard</Link>
      </Empty>
    );
  }

  return <Outlet />;
}
