import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const storageKey = 'educore.motion';

function readPreference() {
  try {
    return window.localStorage.getItem(storageKey) === 'reduced';
  } catch {
    return false;
  }
}

export interface MotionPreference {
  reduced: boolean;
  systemReduced: boolean;
  toggle: () => void;
}

export const MotionContext = createContext<MotionPreference>({ reduced: false, systemReduced: false, toggle: () => {} });
export const useMotion = () => useContext(MotionContext);

export function useMotionPreference(): MotionPreference {
  const [media] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'));
  const [systemReduced, setSystemReduced] = useState(media.matches);
  const [paused, setPaused] = useState(readPreference);
  const reduced = systemReduced || paused;

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
  }, [reduced]);

  useEffect(() => {
    const syncSystem = () => setSystemReduced(media.matches);
    const syncStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setPaused(readPreference());
    };
    media.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncStorage);
    syncSystem();
    return () => {
      media.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncStorage);
    };
  }, [media]);

  function toggle() {
    if (systemReduced) return;
    setPaused(!paused);
    try {
      window.localStorage.setItem(storageKey, paused ? 'full' : 'reduced');
    } catch {
      // Keep the preference for this session when browser storage is blocked.
    }
  }

  return { reduced, systemReduced, toggle };
}

export function MotionToggle() {
  const { reduced, systemReduced, toggle } = useMotion();
  const Icon = reduced ? Play : Pause;
  return (
    <button
      type="button"
      className="motion-toggle"
      aria-label="Motion"
      aria-pressed={!reduced}
      aria-disabled={systemReduced}
      title={systemReduced ? 'Motion is off in your system settings' : reduced ? 'Turn motion on' : 'Turn motion off'}
      onClick={toggle}
    >
      <Icon size={15} aria-hidden="true" />
      <span>Motion {reduced ? 'off' : 'on'}</span>
    </button>
  );
}
