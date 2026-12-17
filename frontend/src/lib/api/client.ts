import axios from 'axios';
import { env } from '../env';
import i18n from '../i18n';
import { authStorage } from '../auth/authStorage';

const ADMIN_PREFIX = '/v1/admin/';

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
  // Sanctum Bearer Token Auth: do NOT send cookies as it conflicts with Bearer token authentication
  withCredentials: false,
});

// ── Request Interceptor ──────────────────────────────────────────
apiClient.interceptors.request.use(
  (config) => {
    // 1️⃣  Accept-Language — synced with the app's current language
    config.headers['Accept-Language'] = i18n.language || 'ar';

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
  (error) => {
    const status = error.response?.status;

    // 401 Unauthorized → clear dashboard auth state & redirect to admin login if inside admin area
    if (status === 401) {
      const isAdminRequest = error.config?.url?.startsWith(ADMIN_PREFIX);
      if (isAdminRequest) {
        authStorage.clear();

        // Redirect to admin login if not already there
        if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
          window.location.href = '/admin/login';
        }
      }
    }

    // 403 Forbidden
    if (status === 403) {
      console.error('[API] Forbidden access');
    }

    // 429 Too Many Requests → rate limited
    if (status === 429) {
      console.warn('[API] Rate limited — slow down requests');
    }

    return Promise.reject(error);
  },
);

export default apiClient;
