import { PERMISSIONS, type PermissionKey } from '@/config/permissions';

/**
 * Dashboard Route Definitions & Nav Items.
 */
export interface DashboardRouteConfig {
  path: string;
  labelKey: string;
  icon: string;
  permission: PermissionKey | PermissionKey[];
}

export const DASHBOARD_NAV_ITEMS: DashboardRouteConfig[] = [
  {
    path: '/admin/dashboard',
    labelKey: 'dashboard:nav.overview',
    icon: 'dashboard',
    permission: PERMISSIONS.DASHBOARD.OVERVIEW_VIEW,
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
    path: '/admin/dashboard/settings',
    labelKey: 'dashboard:nav.settings',
    icon: 'settings',
    permission: [
      PERMISSIONS.SETTINGS.IDENTITY_VIEW,
      PERMISSIONS.SETTINGS.CONTACT_VIEW,
      PERMISSIONS.SETTINGS.SEO_VIEW,
      PERMISSIONS.SETTINGS.PLATFORM_VIEW,
      PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW,
    ],
  },
];
