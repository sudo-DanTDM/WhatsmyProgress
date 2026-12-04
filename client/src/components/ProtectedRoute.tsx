import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/contract';
import { Brand } from './Brand';

export function ProtectedRoute({ allowedRoles, children }: { allowedRoles: UserRole[]; children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="session-loading" role="status">
        <Brand subtitle="Unified School Portal" />
        <p><Loader2 size={17} className="animate-spin" aria-hidden="true" /> Checking your session…</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to={getDashboardRoute(user.role)} replace />;
  return <>{children}</>;
}
