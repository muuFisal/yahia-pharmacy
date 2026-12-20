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
import {
  clearCachedSettings,
  isCacheFresh,
  readCachedSettings,
  readCachedSettingsRaw,
  writeCachedSettings,
} from './settingsCache';

/** Hard ceiling on how long the first paint waits for the settings request. */
const INIT_TIMEOUT_MS = 5000;

interface BrandingProviderProps {
  children: React.ReactNode;
  /** Reports whether the initial settings load is still blocking the first paint. */
  onPendingChange: (pending: boolean) => void;
}

/** Owns storefront settings: stale-while-revalidate fetch, per-language cache, brand name and document branding. */
export const BrandingProvider: React.FC<BrandingProviderProps> = ({ children, onPendingChange }) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { language } = useLanguage();

  // Settings fetched from the API, per language. Cached copies are read on demand below.
  const [fetched, setFetched] = useState<Partial<Record<string, StorefrontSettings>>>({});
  // Stale-while-revalidate: a recent cached copy paints at once and the network check never blocks it. Only a
  // visitor without one (first visit, or a copy older than the TTL) waits for the request (up to INIT_TIMEOUT_MS).
  const [isSettingsLoading, setIsSettingsLoading] = useState(() => !isCacheFresh(language, Date.now()));
  const [isInitTimeout, setIsInitTimeout] = useState(false);
  const controllerRef = useRef<AbortController>(new AbortController());
  // Latest request id per language: a slower, older response (e.g. the mount revalidation racing the admin's
  // post-save refresh) must never overwrite a newer one.
  const requestSeqRef = useRef(0);
  const latestRequestRef = useRef<Partial<Record<string, number>>>({});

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

  /**
   * Always asks the API (the endpoint is `no-cache` + ETag, so an unchanged payload is a cheap 304) and resolves
   * the settings for `lng` with whether they differ from the cached copy; null when the API is unreachable or a
   * newer request for the same language superseded this one. A failure leaves the cached copy untouched.
   */
  const loadSettings = useCallback(async (lng: string, signal: AbortSignal) => {
    if (!env.API_BASE_URL) return null;
    requestSeqRef.current += 1;
    const requestId = requestSeqRef.current;
    latestRequestRef.current[lng] = requestId;
    try {
      const { data } = await apiClient.get<ApiResponse<StorefrontSettingsResponse>>(
        API_ENDPOINTS.STOREFRONT.SETTINGS,
        { signal, headers: { 'Accept-Language': lng } },
      );
      if (signal.aborted || !data || !data.data || latestRequestRef.current[lng] !== requestId) return null;
      const mapped = mapStorefrontSettings(data.data);
      const changed = readCachedSettingsRaw(lng) !== JSON.stringify(mapped);
      writeCachedSettings(lng, mapped, Date.now());
      return { settings: mapped, changed };
    } catch (err: unknown) {
      // Gracefully handle local dev / mock mode when backend is offline
      const errorStatus = (err as { response?: { status?: number } })?.response?.status;
      if (errorStatus !== 404 && !axios.isCancel(err)) {
        console.warn('Using local pharmacy storefront defaults.');
      }
      return null;
    }
  }, []);

  // Revalidate on mount and again whenever the language changes (the payload is locale-resolved). The cached copy
  // (if any) is already on screen; a changed payload replaces it, an unchanged one (304) changes nothing: not even
  // a state update, so the settings reference (and everything memoised on it) stays the same. "Unchanged" means
  // equal to the readable cached copy, so with storage blocked every payload counts as changed and is kept in memory.
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void loadSettings(language, controller.signal)
      .then((result) => {
        if (!result || controller.signal.aborted) return;
        if (result.changed) setFetched((prev) => ({ ...prev, [language]: result.settings }));
      })
      .finally(() => setIsSettingsLoading(false));
    return () => controller.abort();
  }, [language, loadSettings]);

  const refreshSettings = useCallback(async () => {
    clearCachedSettings();
    const result = await loadSettings(language, new AbortController().signal);
    // Replace the whole map: the other language's in-memory copy predates the save and must not be shown when
    // the visitor switches language (it is refetched then; until it arrives the fresh copy of this one is used).
    if (result) setFetched({ [language]: result.settings });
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

  const value = useMemo(() => ({ brandName, settings, refreshSettings }), [brandName, settings, refreshSettings]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};
