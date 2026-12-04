import type { ReactNode } from 'react';
import { Navbar } from './Navbar';

export function IconTile({ icon, size = 'md' }: { icon: ReactNode; size?: 'sm' | 'md' }) {
  return <span aria-hidden="true" className={size === 'sm' ? 'icon-tile icon-tile-small' : 'icon-tile'}>{icon}</span>;
}

export function PortalShell({ children }: { children: ReactNode }) {
  return (
    <div className="workspace">
      <Navbar />
      {children}
    </div>
  );
}
