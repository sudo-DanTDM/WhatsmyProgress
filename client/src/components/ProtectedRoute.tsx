import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/contract';
import { Brand } from './Brand';

export function SessionLoading({ message }: { message: string }) {
  return (
    <div className="session-loading" role="status">
      <Brand />
      <p><Loader2 size={18} className="animate-spin" aria-hidden="true" /> {message}</p>
    </div>
  );
}

export function ProtectedRoute({ allowedRoles, children }: { allowedRoles: UserRole[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading message="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to={getDashboardRoute(user.role)} replace />;
  return <>{children}</>;
}
