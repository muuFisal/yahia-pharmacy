import { useCallback, useState } from 'react';
import { isChimeMuted, setChimeMuted } from '../lib/chime';

/** The persisted mute switch for the new-order sound (`orders_chime_muted`). */
export function useChimeMuted() {
  const [muted, setMuted] = useState(isChimeMuted);
  const toggle = useCallback(() => {
    setMuted((current) => {
      setChimeMuted(!current);
      return !current;
    });
  }, []);
  return { muted, toggle };
}
