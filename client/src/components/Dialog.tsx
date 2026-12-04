import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

const focusable = 'a[href], button, input, select, textarea, [tabindex]';

export function Dialog({ children, labelledBy, onClose, busy = false }: {
  children: ReactNode;
  labelledBy: string;
  onClose: () => void;
  busy?: boolean;
}) {
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    overlay.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, []);

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && !busy) {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(focusable))
      .filter((item) => item.tabIndex >= 0 && !item.matches(':disabled') && item.getClientRects().length > 0);
    const first = items[0];
    const last = items[items.length - 1];

    if (!first || !last) {
      event.preventDefault();
      return;
    }
    if (event.target === event.currentTarget || (event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  return (
    <div ref={overlay} className="dialog-overlay" role="dialog" aria-modal="true"
      aria-labelledby={labelledBy} aria-busy={busy} tabIndex={-1} onKeyDown={handleKey}>
      {children}
    </div>
  );
}
