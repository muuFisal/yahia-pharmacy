import { PERMISSIONS, type PermissionKey } from '@/config/permissions';

/**
 * Dashboard Route Definitions & Nav Items.
 */
export interface DashboardRouteConfig {
  path: string;
  labelKey: string;
  icon: string;
  permission: PermissionKey | PermissionKey[];
  /** Match the path exactly (the overview is a prefix of every other dashboard path). */
  end?: boolean;
  /** Optional sidebar group heading (i18n key); consecutive items share one heading. */
  groupKey?: string;
  /** Shows a live count badge on the item (fed by the dashboard's poller). */
  badge?: 'newOrders';
}

export const DASHBOARD_NAV_ITEMS: DashboardRouteConfig[] = [
  {
    path: '/admin/dashboard',
    labelKey: 'dashboard:nav.overview',
    icon: 'dashboard',
    permission: PERMISSIONS.DASHBOARD.OVERVIEW_VIEW,
    end: true,
  },
  {
    path: '/admin/dashboard/staff',
    labelKey: 'dashboard:nav.staff',
    icon: 'badge',
    permission: PERMISSIONS.STAFF.LIST,
  },
  {
    path: '/admin/dashboard/roles',
    labelKey: 'dashboard:nav.roles',
    icon: 'admin_panel_settings',
    permission: PERMISSIONS.ROLES.LIST,
  },
  {
    path: '/admin/dashboard/content/pages',
    labelKey: 'dashboard:nav.pages',
    icon: 'description',
    permission: PERMISSIONS.CONTENT.PAGES_LIST,
    groupKey: 'dashboard:nav.groups.content',
  },
  {
    path: '/admin/dashboard/content/faqs',
    labelKey: 'dashboard:nav.faqs',
    icon: 'quiz',
    permission: PERMISSIONS.CONTENT.FAQS_LIST,
    groupKey: 'dashboard:nav.groups.content',
  },
  {
    path: '/admin/dashboard/content/faq-categories',
    labelKey: 'dashboard:nav.faqCategories',
    icon: 'category',
    permission: PERMISSIONS.CONTENT.FAQ_CATEGORIES_LIST,
    groupKey: 'dashboard:nav.groups.content',
  },
  {
    path: '/admin/dashboard/catalog/categories',
    labelKey: 'dashboard:nav.categories',
    icon: 'category',
    permission: PERMISSIONS.CATALOG.CATEGORIES_LIST,
    groupKey: 'dashboard:nav.groups.catalog',
  },
  {
    path: '/admin/dashboard/catalog/products',
    labelKey: 'dashboard:nav.products',
    icon: 'medication',
    permission: PERMISSIONS.CATALOG.PRODUCTS_LIST,
    groupKey: 'dashboard:nav.groups.catalog',
  },
  {
    path: '/admin/dashboard/orders',
    labelKey: 'dashboard:nav.orders',
    icon: 'receipt_long',
    permission: PERMISSIONS.ORDERS.LIST,
    groupKey: 'dashboard:nav.groups.sales',
    badge: 'newOrders',
  },
  {
    path: '/admin/dashboard/customers',
    labelKey: 'dashboard:nav.customers',
    icon: 'group',
    permission: PERMISSIONS.CUSTOMERS.LIST,
    groupKey: 'dashboard:nav.groups.sales',
  },
  {
    path: '/admin/dashboard/settings',
    labelKey: 'dashboard:nav.settings',
    icon: 'settings',
    permission: [
      PERMISSIONS.SETTINGS.IDENTITY_VIEW,
      PERMISSIONS.SETTINGS.CONTACT_VIEW,
      PERMISSIONS.SETTINGS.HOME_VIEW,
      PERMISSIONS.SETTINGS.SEO_VIEW,
      PERMISSIONS.SETTINGS.PLATFORM_VIEW,
      PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW,
      PERMISSIONS.SETTINGS.NAVIGATION_VIEW,
      PERMISSIONS.SETTINGS.MESSAGING_VIEW,
      PERMISSIONS.SETTINGS.PRIVACY_VIEW,
    ],
  },
];
