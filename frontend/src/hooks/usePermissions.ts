import { useCallback, useMemo } from 'react';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import type { PermissionKey } from '@/config/permissions';

/**
 * Hook for checking the current admin user's roles and permissions.
 *
 * Must be used inside a `<DashboardContext.Provider>`.
 *
 * @example
 * const { hasPermission, hasRole } = usePermissions();
 * if (hasPermission('dashboard.overview.view')) { ... }
 */
export const usePermissions = () => {
  const { userPermissions, userRoles } = useDashboard();

  /**
   * Check whether the current user has a specific permission.
   * Passing `null` always returns `true` (unrestricted page).
   */
  const hasPermission = useCallback((permission: PermissionKey | null): boolean => {
    if (permission === null) return true;
    return userPermissions.includes(permission);
  }, [userPermissions]);

  /**
   * Check whether the current user has at least one of the given permissions.
   */
  const hasAnyPermission = useCallback((permissions: PermissionKey[]): boolean => {
    return permissions.some((p) => userPermissions.includes(p));
  }, [userPermissions]);

  /**
   * The single access rule shared by the route guard and the sidebar: `null` is unrestricted, a single
   * key must be held, and an array needs any one key (or every key with `all`).
   */
  const isAllowed = useCallback(
    (permission: PermissionKey | PermissionKey[] | null, all = false): boolean => {
      if (permission === null) return true;
      if (Array.isArray(permission)) {
        return all ? permission.every((p) => userPermissions.includes(p)) : hasAnyPermission(permission);
      }
      return userPermissions.includes(permission);
    },
    [userPermissions, hasAnyPermission],
  );

  /**
   * Check whether the current user has a specific role.
   */
  const hasRole = useCallback((role: string): boolean => {
    return userRoles.includes(role);
  }, [userRoles]);

  return useMemo(() => ({
    hasPermission,
    hasAnyPermission,
    isAllowed,
    hasRole,
    userPermissions,
    userRoles,
  }), [hasPermission, hasAnyPermission, isAllowed, hasRole, userPermissions, userRoles]);
};
