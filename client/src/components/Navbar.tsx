import { useState } from 'react';
import { ExternalLink, Loader2, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/contract';
import { Brand } from './Brand';

const roleLabels: Record<UserRole, string> = {
  ULTRA_ADMIN: 'Platform admin',
  SCHOOL_ADMIN: 'School admin',
  TEACHER: 'Teacher',
  PARENT: 'Parent',
};

export function Navbar() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      showToast('Signed out.', 'info');
      navigate('/login', { replace: true });
    } catch {
      showToast('Unable to sign out. Please try again.', 'error');
      setSigningOut(false);
    }
  }

  if (!user) return null;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

  return (
    <header className="workspace-top">
      <div className="workspace-top-inner">
        <Link className="min-w-0" to={getDashboardRoute(user.role)}>
          <Brand subtitle={user.schoolName || 'Unified School Portal'} />
        </Link>
        <div className="workspace-account">
          <Link to="/external-attendance" className="button button-secondary workspace-external">
            <ExternalLink size={15} aria-hidden="true" /><span>External attendance</span>
          </Link>
          <div className="account-identity">
            <span className="account-avatar" aria-hidden="true">{initials || '?'}</span>
            <div className="account-details">
              <span className="account-name">{user.name}</span>
              <span className="role-badge">{roleLabels[user.role]}</span>
            </div>
          </div>
          <button type="button" onClick={handleLogout} disabled={signingOut} className="button button-secondary sign-out" aria-label="Sign out">
            {signingOut ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />}
            <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
