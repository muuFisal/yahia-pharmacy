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
    /** GET — Options `{ value, label }` of one backend enum (e.g. `dosage_forms`) */
    ENUM: (name: string) => `/v1/system/enums/${encodeURIComponent(name)}`,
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
    /** GET — Storefront-visible products (filters, sort, pagination via query) */
    PRODUCTS: '/v1/storefront/products',
    /** GET — One visible product with gallery and related (404 when hidden or unknown) */
    PRODUCT: (slug: string) => `/v1/storefront/products/${encodeURIComponent(slug)}`,
    /** GET — Active categories with their visible-product counts */
    CATEGORIES: '/v1/storefront/categories',
    /** GET — One active category by slug */
    CATEGORY: (slug: string) => `/v1/storefront/categories/${encodeURIComponent(slug)}`,
    /** GET — Catalog facets (price range) */
    CATALOG_FACETS: '/v1/storefront/catalog/facets',
    /** POST — Place a website order (public, throttled, idempotent via the Idempotency-Key header) */
    ORDERS: '/v1/storefront/orders',
  },

} as const;
