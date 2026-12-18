import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_STAFF_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse, PagedResult } from '@/types/api';
import type { StaffListParams, StaffMember, StaffPayload } from './staff.types';

const EMPTY_PAGINATION = { total: 0, per_page: 15, current_page: 1, last_page: 1 };

async function call<T>(run: () => Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await run()).data.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export const staffApi = {
  list: async (params: StaffListParams): Promise<PagedResult<StaffMember>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<StaffMember[]>>(E.LIST, { params });
      return { items: data.data, pagination: data.pagination ?? EMPTY_PAGINATION };
    } catch (error) {
      throw toApiError(error);
    }
  },
  get: (id: number) => call(() => apiClient.get<ApiResponse<StaffMember>>(E.ITEM(id))),
  create: (payload: StaffPayload) => call(() => apiClient.post<ApiResponse<StaffMember>>(E.LIST, payload)),
  update: (id: number, payload: StaffPayload) =>
    call(() => apiClient.put<ApiResponse<StaffMember>>(E.ITEM(id), payload)),
  remove: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.ITEM(id))),
  restore: (id: number) => call(() => apiClient.post<ApiResponse<StaffMember>>(E.RESTORE(id))),
  forceDelete: (id: number) => call(() => apiClient.delete<ApiResponse<unknown>>(E.FORCE(id))),
  resendInvitation: (id: number) =>
    call(() => apiClient.post<ApiResponse<unknown>>(E.RESEND_INVITATION(id))),
};
