import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_STORAGE_KEY } from '../../lib/i18n';
import { LanguageContext } from '../context';
import { storageGet, storageSet } from '../../lib/safeStorage';

type AppLanguage = 'ar' | 'en';

/**
 * Owns the active language: `i18n.changeLanguage`, <html lang dir> and the only
 * write to the `language` localStorage key. i18n bootstraps from that key, so the
 * initial state is read from `i18n.language` rather than from storage again.
 */
export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const [language, setLanguageState] = useState<AppLanguage>(
    i18n.language === 'en' ? 'en' : 'ar',
  );
  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';

  // Persist only a real choice: a first visit with nothing stored keeps nothing (the default stays implicit),
  // while an unsupported stored value ('fr', ...) is overwritten with the language actually in use.
  const firstRun = useRef(true);
  useEffect(() => {
    const isFirst = firstRun.current;
    firstRun.current = false;
    if (isFirst && storageGet(LANGUAGE_STORAGE_KEY) === null) return;
    storageSet(LANGUAGE_STORAGE_KEY, language);
  }, [language]);

  // <html dir/lang> is written by the i18n `languageChanged` listener (lib/i18n.ts), the single writer.
  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      setLanguageState(lang);
      void i18n.changeLanguage(lang);
      return Promise.resolve(true);
    },
    [i18n],
  );

  const value = useMemo(() => ({ language, setLanguage, dir }), [language, setLanguage, dir]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
