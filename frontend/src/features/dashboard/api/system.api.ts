import { apiClient, API_ENDPOINTS } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import type { ApiResponse } from '@/types/api';

export interface LanguageDto {
  code: string;
  name: string;
  native_name: string;
  direction: 'rtl' | 'ltr';
  is_default: boolean;
  /** Open Graph locale (`ar_EG`), null when the backend has none. */
  og_locale?: string | null;
}

export interface EnumOption {
  value: string;
  label: string;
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
  /** Localized options of a backend enum (`GET /system/enums/{name}`). */
  enumOptions: async (name: string): Promise<EnumOption[]> => {
    try {
      const { data } = await apiClient.get<ApiResponse<EnumOption[]>>(API_ENDPOINTS.SYSTEM.ENUM(name));
      return data.data;
    } catch (error) {
      throw toApiError(error);
    }
  },
};
