import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../../../hooks/usePermissions';
import type { PermissionKey } from '@/config/permissions';

interface RequirePermissionProps {
  children?: React.ReactNode;
  permission: PermissionKey | PermissionKey[] | null;
  /** With an array: require every permission instead of any one. */
  all?: boolean;
}

export const RequirePermission: React.FC<RequirePermissionProps> = ({ children, permission, all = false }) => {
  const { isAllowed } = usePermissions();

  if (!isAllowed(permission, all)) {
    // Redirect to 403 Forbidden page within the dashboard
    return <Navigate to="/admin/dashboard/forbidden" replace />;
  }

  return <>{children}</>;
};

export default RequirePermission;
