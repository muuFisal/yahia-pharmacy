import { useEffect, useState } from 'react';
import { rolesApi } from '../api/roles.api';
import type { Role } from '../api/roles.types';

/** Active roles for pickers/filters. `roles` stays null when disabled (viewer lacks staff.roles.list) or on failure. */
export function useRoleOptions(enabled: boolean): { roles: Role[] | null; isLoading: boolean } {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    rolesApi
      .list({ status: 'active', per_page: 100 })
      .then((page) => alive && setRoles(page.items))
      .catch(() => alive && setRoles(null))
      .finally(() => alive && setIsLoading(false));
    return () => {
      alive = false;
    };
  }, [enabled]);

  return { roles, isLoading };
}
