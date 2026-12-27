import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { useMotion } from '../components/MotionToggle';

/** A lit 3D stage made of ordinary elements. It leans slightly towards the pointer. */
export function Stage({ children, className = '', label }: { children: ReactNode; className?: string; label: string }) {
  const { reduced } = useMotion();
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--px', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
    event.currentTarget.style.setProperty('--py', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
  }
  function rest(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty('--px', '0');
    event.currentTarget.style.setProperty('--py', '0');
  }
  return <div className={`stage ${className}`} role="group" aria-label={label} onPointerMove={lean} onPointerLeave={rest}>{children}</div>;
}

/** Top and side faces that turn a flat element into a solid one. */
export const Solid = () => <><i className="face-top" aria-hidden="true" /><i className="face-side" aria-hidden="true" /></>;
export const vars = (values: Record<string, string | number>) => values as CSSProperties;
