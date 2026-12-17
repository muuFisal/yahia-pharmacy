import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DESIGN_TOKENS } from '../../theme/tokens';
import { useBranding } from '../../hooks/useBranding';
import { FontContext } from '../context';

/** Owns the active font: persists it and sets the --font-* variables on <html>. */
export const FontProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useBranding();
  const apiFont = settings?.fontFamily;
  const [activeFont, setActiveFont] = useState<string>(
    () => apiFont || localStorage.getItem('activeFont') || 'cairo',
  );

  // A font coming from the storefront settings API wins over the stored choice.
  const [seenApiFont, setSeenApiFont] = useState(apiFont);
  if (apiFont !== seenApiFont) {
    setSeenApiFont(apiFont);
    if (apiFont) setActiveFont(apiFont);
  }

  useEffect(() => {
    localStorage.setItem('activeFont', activeFont);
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
