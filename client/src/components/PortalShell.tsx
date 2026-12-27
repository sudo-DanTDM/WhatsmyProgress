import { useState, type ReactNode } from 'react';
import { ExternalLink, Loader2, LogOut, type LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/contract';
import { Brand } from './Brand';
import { MotionToggle } from './MotionToggle';

const roleLabels: Record<UserRole, string> = {
  ULTRA_ADMIN: 'Platform admin',
  SCHOOL_ADMIN: 'School admin',
  TEACHER: 'Teacher',
  PARENT: 'Parent',
};

export interface Section<T extends string> { id: T; label: string; short: string; Icon: LucideIcon; count?: number }

export function PortalShell<T extends string>({ sections, active, onSelect, children }: {
  sections: Section<T>[];
  active: T;
  onSelect: (id: T) => void;
  children: ReactNode;
}) {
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
    <div className="workspace">
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="rail">
        <Link className="rail-brand" to={getDashboardRoute(user.role)}>
          <Brand subtitle={user.schoolName || 'School portal'} />
        </Link>
        <nav className="rail-nav" aria-label="Sections">
          {sections.map(({ id, label, short, Icon, count }) => (
            <button key={id} type="button" aria-label={label} aria-current={active === id ? 'page' : undefined} onClick={() => onSelect(id)}>
              <span className="rail-icon"><Icon size={20} aria-hidden="true" /></span>
              <span className="rail-long">{label}</span><span className="rail-short">{short}</span>
              {!!count && <b className="rail-count" aria-label={`${count} need attention`}>{count}</b>}
            </button>
          ))}
        </nav>
        <div className="rail-foot">
          <Link to="/external-attendance" className="rail-link" aria-label="Open Rollcall"><ExternalLink size={18} aria-hidden="true" /><span>Rollcall</span></Link>
          <MotionToggle />
          <div className="rail-account">
            <span className="avatar" aria-hidden="true">{initials || '?'}</span>
            <span className="rail-who"><strong>{user.name}</strong><span>{roleLabels[user.role]}</span></span>
            <button type="button" className="icon-button" onClick={handleLogout} disabled={signingOut} aria-label="Sign out" title="Sign out">
              {signingOut ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <LogOut size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <main className="workspace-main" id="content" tabIndex={-1}>{children}</main>
    </div>
  );
}
