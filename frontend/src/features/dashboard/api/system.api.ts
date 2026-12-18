import { apiClient, API_ENDPOINTS } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import type { ApiResponse } from '@/types/api';

export interface LanguageDto {
  code: string;
  name: string;
  native_name: string;
  direction: 'rtl' | 'ltr';
  is_default: boolean;
}

export const systemApi = {
  languages: async (): Promise<LanguageDto[]> => {
    try {
      const { data } = await apiClient.get<ApiResponse<LanguageDto[]>>(API_ENDPOINTS.SYSTEM.LANGUAGES);
      return data.data;
    } catch (error) {
      throw toApiError(error);
    }
  },
};
