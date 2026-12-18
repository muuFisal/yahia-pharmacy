import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_ROLES_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { PermissionGroup, Role, RoleListParams, RolePayload } from './roles.types';

const EMPTY_PAGINATION = { total: 0, per_page: 15, current_page: 1, last_page: 1 };

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export const rolesApi = {
  list: async (params: RoleListParams): Promise<PagedResult<Role>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<Role[]>>(E.LIST, { params });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  get: (id: number) => call(() => apiClient.get<ApiResponse<Role>>(E.ITEM(id))),
  create: (payload: RolePayload) => call(() => apiClient.post<ApiResponse<Role>>(E.LIST, payload)),
  update: (id: number, payload: RolePayload) => call(() => apiClient.put<ApiResponse<Role>>(E.ITEM(id), payload)),
  remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
  restore: (id: number) => call(() => apiClient.post<ApiResponse<Role>>(E.RESTORE(id))),
  forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
  permissionGroups: () => call(() => apiClient.get<ApiResponse<PermissionGroup[]>>(E.PERMISSIONS)),
};
