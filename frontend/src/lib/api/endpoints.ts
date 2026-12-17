/**
 * Centralized API endpoint constants.
 *
 * Every service file imports paths from here instead of hardcoding strings.
 * This makes refactoring painless and gives us a single source of truth.
 *
 * Convention:
 *  - Static paths  → string constants
 *  - Dynamic paths → functions that accept an id/slug and return the path
 */

import { ADMIN_AUTH_ENDPOINTS } from './dashboard.endpoints';

export const API_ENDPOINTS = {
  // ── Admin Authentication ─────────────────────────────────────
  ADMIN_AUTH: ADMIN_AUTH_ENDPOINTS,

  // ── Storefront Settings ──────────────────────────────────────
  STOREFRONT: {
    /** GET — Get storefront settings (branding, colors, etc.) */
    SETTINGS: '/v1/storefront/settings',
  },

} as const;
