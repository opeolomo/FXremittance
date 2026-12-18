import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';

/** In API mode, sends logged-out visitors to the login page and back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { enabled, me, loading } = useAuth();
  const location = useLocation();
  if (!enabled) return <>{children}</>;
  if (loading) return <div className="py-24 text-center text-sm text-slate-400">Loading…</div>;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return <>{children}</>;
}
