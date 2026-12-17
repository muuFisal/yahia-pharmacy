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
];
