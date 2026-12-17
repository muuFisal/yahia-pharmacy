import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { apiClient, API_ENDPOINTS } from '../../lib/api';
import { env } from '../../lib/env';
import type { ApiResponse } from '../../types/api';
import { useLanguage } from '../../hooks/useLanguage';
import { useTheme } from '../../hooks/useTheme';
import { BrandingContext, type StorefrontSettings } from '../context';
import { applyDocumentBranding } from './applyBranding';
import { isCacheFresh, readCachedSettings, writeCachedSettings } from './settingsCache';

/** Hard ceiling on how long the first paint waits for the settings request. */
const INIT_TIMEOUT_MS = 5000;

interface BrandingProviderProps {
  children: React.ReactNode;
  /** Reports whether the initial settings load is still blocking the first paint. */
  onPendingChange: (pending: boolean) => void;
}

/** Owns storefront settings: fetch, 24h cache, brand name and document branding. */
export const BrandingProvider: React.FC<BrandingProviderProps> = ({ children, onPendingChange }) => {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { language } = useLanguage();

  const [settings, setSettings] = useState<StorefrontSettings | null>(readCachedSettings);
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);
  const [isInitTimeout, setIsInitTimeout] = useState(false);
  const controllerRef = useRef(new AbortController());

  // Fail-safe: never let a slow API block the UI for more than INIT_TIMEOUT_MS.
  useEffect(() => {
    if (!isSettingsLoading) return;
    const timer = setTimeout(() => {
      controllerRef.current.abort();
      setIsInitTimeout(true);
    }, INIT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isSettingsLoading]);

  const pending = isSettingsLoading && !isInitTimeout;
  useEffect(() => {
    onPendingChange(pending);
  }, [pending, onPendingChange]);

  // Fetch storefront settings on mount (with caching).
  useEffect(() => {
    const load = async () => {
      const now = Date.now();
      if (isCacheFresh(now) || !env.API_BASE_URL) {
        setIsSettingsLoading(false);
        return;
      }
      const { signal } = controllerRef.current;
      try {
        const { data } = await apiClient.get<ApiResponse<StorefrontSettings>>(
          API_ENDPOINTS.STOREFRONT.SETTINGS,
          { signal },
        );
        if (!signal.aborted && data && data.data) {
          const s = data.data;
          setSettings(s);
          writeCachedSettings(s, now);
        }
      } catch (err: unknown) {
        // Gracefully handle local dev / mock mode when backend is offline
        const errorStatus = (err as { response?: { status?: number } })?.response?.status;
        if (errorStatus !== 404 && !axios.isCancel(err)) {
          console.warn('Using local pharmacy storefront defaults.');
        }
      } finally {
        setIsSettingsLoading(false);
      }
    };
    void load();
  }, []);

  useEffect(() => {
    if (settings) applyDocumentBranding(settings, theme);
  }, [settings, theme]);

  // Without a backend brand name, the localized default follows the language.
  const apiBrandName = settings?.brandName;
  const brandName = useMemo(
    () => apiBrandName || t('common:brand.name', { lng: language }),
    [apiBrandName, t, language],
  );
  const lastLanguage = useRef(language);
  useEffect(() => {
    if (lastLanguage.current === language) return;
    lastLanguage.current = language;
    if (apiBrandName) return;
    document.title = i18n.t('common:brand.documentTitle', {
      lng: language,
      name: i18n.t('common:brand.name', { lng: language }),
      tagline: i18n.t('common:brand.tagline', { lng: language }),
    });
  }, [language, apiBrandName, i18n]);

  const value = useMemo(() => ({ brandName, settings }), [brandName, settings]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};
