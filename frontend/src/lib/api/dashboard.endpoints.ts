/**
 * Admin API endpoints.
 * Only the auth group lives here for now; later phases add their own groups.
 * Every path sits under /v1/admin/ so the client can attach the admin Bearer token.
 */
export const ADMIN_AUTH_ENDPOINTS = {
  /** POST — Login admin/staff */
  LOGIN: '/v1/admin/auth/login',
  /** POST — Logout admin user */
  LOGOUT: '/v1/admin/auth/logout',
  /** GET  — Current admin user (profile, roles, permissions) */
  ME: '/v1/admin/auth/me',
  /** POST — Refresh the access token */
  REFRESH: '/v1/admin/auth/refresh',
  /** POST — Request a password-reset OTP */
  FORGOT_PASSWORD: '/v1/admin/auth/forgot-password',
  /** POST — Verify the password-reset OTP */
  VERIFY_OTP: '/v1/admin/auth/verify-otp',
  /** POST — Resend the password-reset OTP */
  RESEND_OTP: '/v1/admin/auth/resend-otp',
  /** POST — Reset password after OTP verification */
  RESET_PASSWORD: '/v1/admin/auth/reset-password',
  /** POST — Change password (re-issues the session) */
  CHANGE_PASSWORD: '/v1/admin/auth/change-password',
  /** PUT  — Update profile */
  UPDATE_PROFILE: '/v1/admin/auth/profile',
  /** POST — Upload avatar */
  UPLOAD_AVATAR: '/v1/admin/auth/profile/avatar',
  /** POST — Accept a staff invitation (signs the admin in) */
  ACCEPT_INVITATION: '/v1/admin/auth/accept-invitation',
} as const;

export const ADMIN_STAFF_ENDPOINTS = {
  /** GET (list) / POST (create) */
  LIST: '/v1/admin/staff',
  /** GET / PUT / DELETE */
  ITEM: (id: number) => `/v1/admin/staff/${id}`,
  /** POST — restore a trashed staff member */
  RESTORE: (id: number) => `/v1/admin/staff/${id}/restore`,
  /** DELETE — permanently delete a trashed staff member */
  FORCE: (id: number) => `/v1/admin/staff/${id}/force`,
  /** POST — resend the invitation mail */
  RESEND_INVITATION: (id: number) => `/v1/admin/staff/${id}/resend-invitation`,
} as const;

export const ADMIN_ROLES_ENDPOINTS = {
  LIST: '/v1/admin/roles',
  ITEM: (id: number) => `/v1/admin/roles/${id}`,
  RESTORE: (id: number) => `/v1/admin/roles/${id}/restore`,
  FORCE: (id: number) => `/v1/admin/roles/${id}/force`,
  /** GET — permission groups for the role matrix */
  PERMISSIONS: '/v1/admin/permissions',
} as const;

export const ADMIN_SETTINGS_ENDPOINTS = {
  /** GET (full translation maps) / POST (multipart or JSON update) for one settings group */
  GROUP: (group: string) => `/v1/admin/settings/${group}`,
} as const;

export const ADMIN_CONTENT_PAGES_ENDPOINTS = {
  /** GET (list) / POST (create, multipart) */
  LIST: '/v1/admin/content/pages',
  /** GET / POST (update, multipart) / DELETE */
  ITEM: (id: number) => `/v1/admin/content/pages/${id}`,
  RESTORE: (id: number) => `/v1/admin/content/pages/${id}/restore`,
  FORCE: (id: number) => `/v1/admin/content/pages/${id}/force`,
} as const;

const faqEndpoints = (base: string) => ({
  /** GET (list) / POST (create) */
  LIST: base,
  /** GET / PUT / DELETE */
  ITEM: (id: number) => `${base}/${id}`,
  RESTORE: (id: number) => `${base}/${id}/restore`,
  FORCE: (id: number) => `${base}/${id}/force`,
  /** POST `{ ids }` — the full ordered id list */
  REORDER: `${base}/reorder`,
});

export const ADMIN_CONTENT_FAQS_ENDPOINTS = faqEndpoints('/v1/admin/content/faqs');
export const ADMIN_CONTENT_FAQ_CATEGORIES_ENDPOINTS = faqEndpoints('/v1/admin/content/faq-categories');

export const ADMIN_CATALOG_CATEGORIES_ENDPOINTS = {
  /** GET (list) / POST (create, multipart) */
  LIST: '/v1/admin/catalog/categories',
  /** GET / POST (update, multipart) / DELETE */
  ITEM: (id: number) => `/v1/admin/catalog/categories/${id}`,
  RESTORE: (id: number) => `/v1/admin/catalog/categories/${id}/restore`,
  FORCE: (id: number) => `/v1/admin/catalog/categories/${id}/force`,
  /** POST `{ ids }`: the full ordered id list */
  REORDER: '/v1/admin/catalog/categories/reorder',
} as const;

export const ADMIN_CATALOG_PRODUCTS_ENDPOINTS = {
  /** GET (list) / POST (create, multipart) */
  LIST: '/v1/admin/catalog/products',
  /** GET `{ total, active, out_of_stock, on_offer, requires_prescription }` (needs `view_stats`) */
  METRICS: '/v1/admin/catalog/products/metrics',
  /** GET / POST (update, multipart) / DELETE */
  ITEM: (id: number) => `/v1/admin/catalog/products/${id}`,
  RESTORE: (id: number) => `/v1/admin/catalog/products/${id}/restore`,
  FORCE: (id: number) => `/v1/admin/catalog/products/${id}/force`,
  /** POST multipart `images[]` (max 8 in total) */
  IMAGES: (id: number) => `/v1/admin/catalog/products/${id}/images`,
  /** POST `{ ids }`: the full ordered gallery id list */
  IMAGES_REORDER: (id: number) => `/v1/admin/catalog/products/${id}/images/reorder`,
  IMAGE: (id: number, imageId: number) => `/v1/admin/catalog/products/${id}/images/${imageId}`,
} as const;

export const ADMIN_ORDERS_ENDPOINTS = {
  /** GET (list; filters `status, source, search, date_from, date_to, customer_id, page, per_page`) */
  LIST: '/v1/admin/orders',
  /** GET `{ today_count, new_count, delivered_this_month, delivered_revenue_this_month }` (needs `view_stats`) */
  METRICS: '/v1/admin/orders/metrics',
  /** GET `{ count }`: orders still in `new` (polled by the sidebar badge) */
  NEW_COUNT: '/v1/admin/orders/new-count',
  /** GET (order) / PUT (edit a `new` order) */
  ITEM: (id: number) => `/v1/admin/orders/${id}`,
  /** POST (no body): new -> confirmed */
  CONFIRM: (id: number) => `/v1/admin/orders/${id}/confirm`,
  /** POST (no body): confirmed -> delivered */
  DELIVER: (id: number) => `/v1/admin/orders/${id}/deliver`,
  /** POST `{ reason }` (required, max 500): new|confirmed -> cancelled */
  CANCEL: (id: number) => `/v1/admin/orders/${id}/cancel`,
} as const;

export const ADMIN_CUSTOMERS_ENDPOINTS = {
  /** GET (list; `search, sort, direction, page, per_page`; sort one of `name, phone, orders_count, delivered_count, delivered_total, last_order_at`) */
  LIST: '/v1/admin/customers',
  /** GET (customer + aggregates + `orders` paginated through `?page=`) */
  ITEM: (id: number) => `/v1/admin/customers/${id}`,
} as const;
