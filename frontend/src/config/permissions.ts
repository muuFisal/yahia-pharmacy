/**
 * RBAC Permission Constants for the Dashboard.
 *
 * Keys follow `module.sub.action` where action is one of:
 * list, view, create, update, delete, restore, force_delete, view_stats.
 * Mirrors backend config/permissions.php exactly.
 */
export const PERMISSIONS = {
  DASHBOARD: {
    OVERVIEW_VIEW: 'dashboard.overview.view',
  },
  STAFF: {
    LIST: 'staff.staff.list',
    VIEW: 'staff.staff.view',
    CREATE: 'staff.staff.create',
    UPDATE: 'staff.staff.update',
    DELETE: 'staff.staff.delete',
    RESTORE: 'staff.staff.restore',
    FORCE_DELETE: 'staff.staff.force_delete',
  },
  ROLES: {
    LIST: 'staff.roles.list',
    VIEW: 'staff.roles.view',
    CREATE: 'staff.roles.create',
    UPDATE: 'staff.roles.update',
    DELETE: 'staff.roles.delete',
    RESTORE: 'staff.roles.restore',
    FORCE_DELETE: 'staff.roles.force_delete',
  },
  SETTINGS: {
    IDENTITY_VIEW: 'settings.identity.view',
    IDENTITY_UPDATE: 'settings.identity.update',
    CONTACT_VIEW: 'settings.contact.view',
    CONTACT_UPDATE: 'settings.contact.update',
    HOME_VIEW: 'settings.home.view',
    HOME_UPDATE: 'settings.home.update',
    SEO_VIEW: 'settings.seo.view',
    SEO_UPDATE: 'settings.seo.update',
    PLATFORM_VIEW: 'settings.platform.view',
    PLATFORM_UPDATE: 'settings.platform.update',
    ANNOUNCEMENT_VIEW: 'settings.announcement.view',
    ANNOUNCEMENT_UPDATE: 'settings.announcement.update',
    NAVIGATION_VIEW: 'settings.navigation.view',
    NAVIGATION_UPDATE: 'settings.navigation.update',
    MESSAGING_VIEW: 'settings.messaging.view',
    MESSAGING_UPDATE: 'settings.messaging.update',
    PRIVACY_VIEW: 'settings.privacy.view',
    PRIVACY_UPDATE: 'settings.privacy.update',
  },
  CONTENT: {
    PAGES_LIST: 'content.pages.list',
    PAGES_VIEW: 'content.pages.view',
    PAGES_CREATE: 'content.pages.create',
    PAGES_UPDATE: 'content.pages.update',
    PAGES_DELETE: 'content.pages.delete',
    PAGES_RESTORE: 'content.pages.restore',
    PAGES_FORCE_DELETE: 'content.pages.force_delete',
    FAQS_LIST: 'content.faqs.list',
    FAQS_VIEW: 'content.faqs.view',
    FAQS_CREATE: 'content.faqs.create',
    FAQS_UPDATE: 'content.faqs.update',
    FAQS_DELETE: 'content.faqs.delete',
    FAQS_RESTORE: 'content.faqs.restore',
    FAQS_FORCE_DELETE: 'content.faqs.force_delete',
    FAQ_CATEGORIES_LIST: 'content.faq_categories.list',
    FAQ_CATEGORIES_VIEW: 'content.faq_categories.view',
    FAQ_CATEGORIES_CREATE: 'content.faq_categories.create',
    FAQ_CATEGORIES_UPDATE: 'content.faq_categories.update',
    FAQ_CATEGORIES_DELETE: 'content.faq_categories.delete',
    FAQ_CATEGORIES_RESTORE: 'content.faq_categories.restore',
    FAQ_CATEGORIES_FORCE_DELETE: 'content.faq_categories.force_delete',
  },
  CATALOG: {
    CATEGORIES_LIST: 'catalog.categories.list',
    CATEGORIES_VIEW: 'catalog.categories.view',
    CATEGORIES_CREATE: 'catalog.categories.create',
    CATEGORIES_UPDATE: 'catalog.categories.update',
    CATEGORIES_DELETE: 'catalog.categories.delete',
    CATEGORIES_RESTORE: 'catalog.categories.restore',
    CATEGORIES_FORCE_DELETE: 'catalog.categories.force_delete',
    PRODUCTS_LIST: 'catalog.products.list',
    PRODUCTS_VIEW: 'catalog.products.view',
    PRODUCTS_CREATE: 'catalog.products.create',
    PRODUCTS_UPDATE: 'catalog.products.update',
    PRODUCTS_DELETE: 'catalog.products.delete',
    PRODUCTS_RESTORE: 'catalog.products.restore',
    PRODUCTS_FORCE_DELETE: 'catalog.products.force_delete',
    PRODUCTS_VIEW_STATS: 'catalog.products.view_stats',
  },
  ORDERS: {
    LIST: 'orders.orders.list',
    VIEW: 'orders.orders.view',
    CREATE: 'orders.orders.create',
    UPDATE: 'orders.orders.update',
    CONFIRM: 'orders.orders.confirm',
    DELIVER: 'orders.orders.deliver',
    CANCEL: 'orders.orders.cancel',
    VIEW_STATS: 'orders.orders.view_stats',
  },
  CUSTOMERS: {
    LIST: 'customers.customers.list',
    VIEW: 'customers.customers.view',
  },
  SYSTEM: {
    AUDIT_LOGS_LIST: 'system.audit_logs.list',
  },
} as const;

type ValueOf<T> = T[keyof T];

export type PermissionKey = ValueOf<{
  [G in keyof typeof PERMISSIONS]: ValueOf<(typeof PERMISSIONS)[G]>;
}>;
