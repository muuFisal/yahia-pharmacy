import axios from 'axios';
import { env } from '../env';
import i18n from '../i18n';
import { authStorage } from '../auth/authStorage';
import { forceLogoutDisabled, redirectToLogin, refreshSession } from '../auth/session';
import type { InternalAxiosRequestConfig } from 'axios';

const ADMIN_PREFIX = '/v1/admin/';

/** Public admin auth endpoints: their 401 means "wrong credentials / code", never "session expired". */
const NO_REFRESH_PATHS = [
  'auth/login',
  'auth/refresh',
  'auth/logout',
  'auth/forgot-password',
  'auth/verify-otp',
  'auth/reset-password',
  'auth/resend-otp',
  'auth/accept-invitation',
].map((path) => `${ADMIN_PREFIX}${path}`);

const isAdminUrl = (url: string | undefined): boolean => url?.startsWith(ADMIN_PREFIX) ?? false;
const isPublicAuthUrl = (url: string | undefined): boolean =>
  NO_REFRESH_PATHS.some((path) => url?.startsWith(path));

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

// ─────────────────────────────────────────────────────────────────
// Axios instance — every API call in the app goes through here.
// Automatically attaches: Accept-Language, Dashboard Bearer token.
// ─────────────────────────────────────────────────────────────────

const apiClient = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  // Same-origin (Vite proxy in dev, same domain in production): the browser attaches the
  // HttpOnly refresh cookie by itself, scoped to /api/v1/admin/auth.
  withCredentials: true,
});

// ── Request Interceptor ──────────────────────────────────────────
apiClient.interceptors.request.use(
  (config) => {
    // 1️⃣  Accept-Language — synced with the app's current language
    // (a caller may pin the language explicitly, e.g. the storefront settings fetch)
    if (!config.headers['Accept-Language']) config.headers['Accept-Language'] = i18n.language || 'ar';

    // 2️⃣  Authorization — Bearer token for dashboard authenticated endpoints
    const isAdminRequest = config.url?.startsWith(ADMIN_PREFIX);
    if (isAdminRequest) {
      const token = authStorage.getAccessToken();
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response Interceptor ─────────────────────────────────────────
apiClient.interceptors.response.use(
  // Success — unwrap normally
  (response) => response,

  // Error handling
  async (error) => {
    const status = error.response?.status;
    const config: RetriableConfig | undefined = error.config;
    const url = config?.url;

    // 401 on a protected admin call → renew the access token once, then replay the request.
    if (status === 401 && config && isAdminUrl(url) && !isPublicAuthUrl(url)) {
      if (!config._retried) {
        config._retried = true;
        const result = await refreshSession();
        if (result.kind === 'ok') {
          return apiClient(config); // the request interceptor attaches the new Bearer
        }
        if (result.kind === 'transient') {
          // Offline / 5xx while renewing: the session may be fine. Fail this request, keep the token.
          return Promise.reject(error);
        }
      }
      authStorage.clear();
      redirectToLogin();
    }

    // 403 ACCOUNT_DISABLED → the account was deactivated: force logout, never retry.
    if (
      status === 403 &&
      error.response?.data?.code === 'ACCOUNT_DISABLED' &&
      isAdminUrl(url) &&
      !isPublicAuthUrl(url)
    ) {
      forceLogoutDisabled();
    }

    // 429 Too Many Requests → rate limited
    if (status === 429) {
      console.warn('[API] Rate limited — slow down requests');
    }

    return Promise.reject(error);
  },
);

export default apiClient;
