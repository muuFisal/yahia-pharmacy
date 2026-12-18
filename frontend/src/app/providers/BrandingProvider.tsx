import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { apiClient, API_ENDPOINTS } from '../../lib/api';
import { env } from '../../lib/env';
import type { ApiResponse } from '../../types/api';
import { useLanguage } from '../../hooks/useLanguage';
import { useTheme } from '../../hooks/useTheme';
import { mapStorefrontSettings } from '../../features/website/settings/storefrontSettings.mapper';
import type { StorefrontSettingsResponse } from '../../features/website/settings/storefrontSettings.types';
import { BrandingContext, type StorefrontSettings } from '../context';
import { applyDocumentBranding } from './applyBranding';
import { clearCachedSettings, isCacheFresh, readCachedSettings, writeCachedSettings } from './settingsCache';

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

  // Settings fetched from the API, per language. Cached copies (24 h) are read on demand below.
  const [fetched, setFetched] = useState<Partial<Record<string, StorefrontSettings>>>({});
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);
  const [isInitTimeout, setIsInitTimeout] = useState(false);
  const controllerRef = useRef<AbortController>(new AbortController());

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

  /** Resolves the fresh settings for `lng`, or null when the cache is fresh / the API is unreachable. */
  const loadSettings = useCallback(async (lng: string, force: boolean, signal: AbortSignal) => {
    const now = Date.now();
    if (!env.API_BASE_URL) return null;
    if (!force && isCacheFresh(lng, now)) return null;
    try {
      const { data } = await apiClient.get<ApiResponse<StorefrontSettingsResponse>>(
        API_ENDPOINTS.STOREFRONT.SETTINGS,
        { signal, headers: { 'Accept-Language': lng } },
      );
      if (signal.aborted || !data || !data.data) return null;
      const mapped = mapStorefrontSettings(data.data);
      writeCachedSettings(lng, mapped, now);
      return mapped;
    } catch (err: unknown) {
      // Gracefully handle local dev / mock mode when backend is offline
      const errorStatus = (err as { response?: { status?: number } })?.response?.status;
      if (errorStatus !== 404 && !axios.isCancel(err)) {
        console.warn('Using local pharmacy storefront defaults.');
      }
      return null;
    }
  }, []);

  // Load on mount and again whenever the language changes (the payload is locale-resolved).
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void loadSettings(language, false, controller.signal)
      .then((result) => {
        if (result && !controller.signal.aborted) setFetched((prev) => ({ ...prev, [language]: result }));
      })
      .finally(() => setIsSettingsLoading(false));
    return () => controller.abort();
  }, [language, loadSettings]);

  const refreshSettings = useCallback(async () => {
    clearCachedSettings();
    const result = await loadSettings(language, true, new AbortController().signal);
    if (result) setFetched((prev) => ({ ...prev, [language]: result }));
  }, [language, loadSettings]);

  // This language's settings; while they load, the other language's (colors and logos do not depend on it).
  const settings = useMemo<StorefrontSettings | null>(() => {
    const other = language === 'ar' ? 'en' : 'ar';
    return (
      fetched[language] ?? readCachedSettings(language) ?? fetched[other] ?? readCachedSettings(other) ?? null
    );
  }, [fetched, language]);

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

  const value = useMemo(() => ({ brandName, settings, refreshSettings }), [brandName, settings, refreshSettings]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};
