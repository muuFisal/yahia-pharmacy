import { useEffect, useState } from 'react';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { rolesApi } from '../api/roles.api';
import type { PermissionGroup } from '../api/roles.types';

export function usePermissionGroups(): { groups: PermissionGroup[]; isLoading: boolean; error: ApiError | null } {
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let alive = true;
    rolesApi
      .permissionGroups()
      .then((rows) => alive && setGroups(rows))
      .catch((e: unknown) => alive && setError(toApiError(e)))
      .finally(() => alive && setIsLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  return { groups, isLoading, error };
}
