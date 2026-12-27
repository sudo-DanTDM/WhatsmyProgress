import type { ReactNode } from 'react';
import { Loader2, RefreshCw, X, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Dialog } from '../components/Dialog';

/** Keeps the open section in the address, so Back and refresh behave. */
export function useSection<T extends string>(allowed: readonly T[]): [T, (id: T) => void] {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') as T | null;
  const active = view && allowed.includes(view) ? view : allowed[0];
  return [active, (id) => { setParams(id === allowed[0] ? {} : { view: id }); window.scrollTo(0, 0); }];
}

export function PageHead({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1><p>{children}</p></div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Field({ label, htmlFor, hint, wide, children }: { label: string; htmlFor: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'wide' : undefined}>
      <label className="field-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function RefreshButton({ busy, disabled, onClick }: { busy: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="button button-quiet button-small" disabled={busy || disabled} onClick={onClick}>
      <RefreshCw size={16} className={busy ? 'animate-spin' : undefined} aria-hidden="true" />Refresh
    </button>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return <div className="empty" role="status"><Loader2 size={26} className="animate-spin" aria-hidden="true" /><p>{children}</p></div>;
}

export function Empty({ Icon, title, children }: { Icon: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-arch"><Icon size={26} aria-hidden="true" /></span><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}

export function ViewSwitch<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Array<{ value: T; label: string; Icon: LucideIcon }>; onChange: (value: T) => void;
}) {
  return (
    <div className="switch" role="group" aria-label={label}>
      {options.map(({ value: option, label: text, Icon }) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}><Icon size={17} aria-hidden="true" />{text}</button>
      ))}
    </div>
  );
}

export function Modal({ id, title, subtitle, busy, wide, onClose, children }: {
  id: string; title: string; subtitle?: ReactNode; busy: boolean; wide?: boolean; onClose: () => void; children: ReactNode;
}) {
  return (
    <Dialog labelledBy={id} busy={busy} onClose={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`}>
        <div className="modal-head">
          <div><h2 id={id}>{title}</h2>{subtitle && <div className="modal-sub">{subtitle}</div>}</div>
          <button type="button" className="icon-button" disabled={busy} onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </Dialog>
  );
}

export const longDate = (iso: string) => {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00` : iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const genderLabel = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' } as const;
/** Demo sign-ins appear in local development, or where VITE_SHOW_DEMO=true is set on purpose. */
export const showDemo = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';
