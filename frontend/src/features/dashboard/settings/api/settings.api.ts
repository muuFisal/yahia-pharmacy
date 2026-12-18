import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { ADMIN_SETTINGS_ENDPOINTS as E } from '@/lib/api/dashboard.endpoints';
import type { ApiResponse } from '@/types/api';
import type { SettingGroup } from './settings.types';

/** JSON for groups without files; multipart FormData for groups with images. */
export type SettingsPayload = FormData | Record<string, unknown>;

export const settingsApi = {
  get: async <T>(group: SettingGroup): Promise<T> => {
    try {
      return (await apiClient.get<ApiResponse<T>>(E.GROUP(group))).data.data;
    } catch (error) {
      throw toApiError(error);
    }
  },
  update: async <T>(group: SettingGroup, payload: SettingsPayload): Promise<T> => {
    try {
      const config = payload instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined;
      return (await apiClient.post<ApiResponse<T>>(E.GROUP(group), payload, config)).data.data;
    } catch (error) {
      throw toApiError(error);
    }
  },
};
