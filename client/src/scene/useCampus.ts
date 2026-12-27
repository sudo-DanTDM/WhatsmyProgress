import { useEffect, useRef, useState } from 'react';
import { useMotion } from '../components/MotionToggle';
import type { Campus } from './campus';

/** Loads the 3D campus after the page's own text is on screen. If it cannot run, the page works without it. */
export function useCampus(view: 'day' | 'door', onDesk?: (index: number) => void) {
  const { reduced } = useMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const campus = useRef<Campus | null>(null);
  const desk = useRef(onDesk);
  desk.current = onDesk;
  const [state, setState] = useState<'loading' | 'ready' | 'off'>('loading');

  useEffect(() => {
    let cancelled = false;
    void import('./campus')
      .then(({ createCampus }) => {
        if (cancelled || !canvas.current) return;
        campus.current = createCampus({ canvas: canvas.current, reduced, view, onDesk: (index) => desk.current?.(index) });
        setState('ready');
      })
      .catch(() => { if (!cancelled) setState('off'); });
    return () => {
      cancelled = true;
      campus.current?.dispose();
      campus.current = null;
    };
  }, [reduced, view]);

  // A disposed WebGL canvas cannot be reused, so a new motion setting gets a new one.
  return { canvas, canvasKey: `${view}-${reduced}`, campus, state };
}
