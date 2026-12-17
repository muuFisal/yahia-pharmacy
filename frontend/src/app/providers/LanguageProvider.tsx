import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_STORAGE_KEY } from '../../lib/i18n';
import { LanguageContext } from '../context';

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

  useEffect(() => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }, [language]);

  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      setLanguageState(lang);
      void i18n.changeLanguage(lang);
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
      return Promise.resolve(true);
    },
    [i18n],
  );

  const value = useMemo(() => ({ language, setLanguage, dir }), [language, setLanguage, dir]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
