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

  // ── System (public) ──────────────────────────────────────────
  SYSTEM: {
    /** GET — Active languages (code, native_name, direction, is_default) */
    LANGUAGES: '/v1/system/languages',
  },

  // ── Storefront Settings ──────────────────────────────────────
  STOREFRONT: {
    /** GET — Get storefront settings (branding, colors, etc.) */
    SETTINGS: '/v1/storefront/settings',
    /** GET — Published CMS page links (slug, title, path), in display order */
    PAGES: '/v1/storefront/pages',
    /** GET — One published CMS page by slug (404 when unknown or unpublished) */
    PAGE: (slug: string) => `/v1/storefront/pages/${encodeURIComponent(slug)}`,
    /** GET — Active FAQ groups with their questions */
    FAQS: '/v1/storefront/faqs',
  },

} as const;
