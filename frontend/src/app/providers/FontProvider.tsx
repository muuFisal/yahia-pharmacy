import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DESIGN_TOKENS } from '../../theme/tokens';
import { useBranding } from '../../hooks/useBranding';
import { FontContext } from '../context';
import { storageGet, storageSet } from '../../lib/safeStorage';

const DEFAULT_FONT = 'cairo';
const isKnownFont = (id: string): boolean => DESIGN_TOKENS.fonts.some((f) => f.id === id);

/** Owns the active font: persists it and sets the --font-* variables on <html>. */
export const FontProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useBranding();
  const apiFont = settings?.fontFamily;
  // A stored id of a font that no longer exists (e.g. the retired poppins / ibm-plex) falls back to the default
  // and is overwritten below, so stale storage cleans itself up.
  const [activeFont, setActiveFont] = useState<string>(() => {
    const stored = storageGet('activeFont');
    return apiFont || (stored && isKnownFont(stored) ? stored : DEFAULT_FONT);
  });

  // A font coming from the storefront settings API wins over the stored choice.
  const [seenApiFont, setSeenApiFont] = useState(apiFont);
  if (apiFont !== seenApiFont) {
    setSeenApiFont(apiFont);
    if (apiFont) setActiveFont(apiFont);
  }

  useEffect(() => {
    storageSet('activeFont', activeFont);
    const fontConfig = DESIGN_TOKENS.fonts.find((f) => f.id === activeFont);
    if (!fontConfig) return;
    const root = document.documentElement.style;
    root.setProperty('--font-primary-family', fontConfig.family);
    root.setProperty(
      '--font-secondary-family',
      activeFont === 'inter' ? fontConfig.family : '"Inter", sans-serif',
    );
  }, [activeFont]);

  const setFont = useCallback((fontId: string) => setActiveFont(fontId), []);
  const value = useMemo(
    () => ({ activeFont, setFont, fontOptions: DESIGN_TOKENS.fonts }),
    [activeFont, setFont],
  );
  return <FontContext.Provider value={value}>{children}</FontContext.Provider>;
};
