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
    SEO_VIEW: 'settings.seo.view',
    SEO_UPDATE: 'settings.seo.update',
    PLATFORM_VIEW: 'settings.platform.view',
    PLATFORM_UPDATE: 'settings.platform.update',
    ANNOUNCEMENT_VIEW: 'settings.announcement.view',
    ANNOUNCEMENT_UPDATE: 'settings.announcement.update',
  },
  SYSTEM: {
    AUDIT_LOGS_LIST: 'system.audit_logs.list',
  },
} as const;

type ValueOf<T> = T[keyof T];

export type PermissionKey = ValueOf<{
  [G in keyof typeof PERMISSIONS]: ValueOf<(typeof PERMISSIONS)[G]>;
}>;
