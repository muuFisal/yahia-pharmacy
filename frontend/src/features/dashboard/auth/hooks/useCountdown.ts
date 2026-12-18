import { useCallback, useEffect, useState } from 'react';

/** Whole-second countdown, optionally already running at mount. `start(n)` (re)arms it; `remaining` is 0 when idle. */
export function useCountdown(initialSeconds = 0) {
  const [remaining, setRemaining] = useState(initialSeconds);
  const isActive = remaining > 0;

  // One interval for the whole run (keyed on active/idle, not on every tick).
  useEffect(() => {
    if (!isActive) return;
    const id = window.setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearInterval(id);
  }, [isActive]);

  const start = useCallback((seconds: number) => setRemaining(Math.max(0, Math.ceil(seconds))), []);

  return { remaining, start };
}
