import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { storageGet, storageSet } from '../../lib/safeStorage';
import { ThemeContext } from '../context';

type ThemeMode = 'light' | 'dark';

/**
 * Owns light/dark mode: persists it and keeps exactly one of the `light` / `dark` classes on <html>
 * (public/theme-init.js applies the stored choice before the first paint the same way).
 */
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => (storageGet('theme') === 'dark' ? 'dark' : 'light'));

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    storageSet('theme', theme);
    const root = document.documentElement.classList;
    root.remove(theme === 'dark' ? 'light' : 'dark');
    root.add(theme);
  }, [theme]);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
