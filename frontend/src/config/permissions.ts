/**
 * RBAC Permission Constants for the Dashboard.
 *
 * Keys follow `module.sub.action` where action is one of:
 * list, view, create, update, delete, restore, force_delete, view_stats.
 * Phase 2 adds the real module groups.
 */
export const PERMISSIONS = {
  DASHBOARD: {
    OVERVIEW_VIEW: 'dashboard.overview.view',
  },
} as const;

type ValueOf<T> = T[keyof T];

export type PermissionKey = ValueOf<{
  [G in keyof typeof PERMISSIONS]: ValueOf<(typeof PERMISSIONS)[G]>;
}>;
