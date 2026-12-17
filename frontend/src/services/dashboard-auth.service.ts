import { apiClient, API_ENDPOINTS } from '@/lib/api';
import { authStorage } from '@/lib/auth/authStorage';
import type {
  ApiResponse,
  DashboardUser,
  DashboardLoginRequest,
  DashboardLoginResponse,
  DashboardResetPasswordPayload,
  DashboardUpdateProfilePayload,
  DashboardChangePasswordPayload,
} from '@/types/api';

/**
 * Dashboard Authentication service — handles admin/staff dashboard API calls.
 */
export const DashboardAuthService = {
  /**
   * Login with email & password.
   * Keeps the token in memory only; any failure is rethrown to the caller.
   */
  login: async (credentials: DashboardLoginRequest): Promise<DashboardLoginResponse> => {
    const { data } = await apiClient.post<ApiResponse<DashboardLoginResponse>>(
      API_ENDPOINTS.ADMIN_AUTH.LOGIN,
      credentials,
    );
    authStorage.setAccessToken(data.data.token);
    return data.data;
  },

  /**
   * Logout — revokes the current admin token on the server.
   * Local auth state is always cleared, even if the request fails.
   */
  logout: async (): Promise<void> => {
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN_AUTH.LOGOUT);
    } catch {
      // Ignore: the local token is dropped below regardless.
    } finally {
      authStorage.clear();
    }
  },

  /**
   * Get the currently authenticated dashboard user. Rejects on any failure.
   */
  getMe: async (): Promise<DashboardUser> => {
    const { data } = await apiClient.get<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.ME,
    );
    return data.data;
  },

  /** Whether an in-memory admin token exists */
  isAuthenticated: (): boolean => authStorage.getAccessToken() !== null,

  /**
   * Request a password reset OTP by email.
   */
  forgotPassword: async (email: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.FORGOT_PASSWORD,
      { email },
    );
    return data.message;
  },

  /**
   * Verify the forgot password OTP.
   */
  forgotVerifyOtp: async (email: string, token: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.VERIFY_OTP,
      { email, token },
    );
    return data.message;
  },

  /**
   * Resend forgot password OTP code.
   */
  forgotResendOtp: async (email: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.RESEND_OTP,
      { email },
    );
    return data.message;
  },

  /**
   * Reset password after successful OTP verification.
   */
  resetPassword: async (payload: DashboardResetPasswordPayload): Promise<DashboardUser> => {
    const { data } = await apiClient.post<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.RESET_PASSWORD,
      payload,
    );
    return data.data;
  },

  /**
   * Update dashboard user profile.
   */
  updateProfile: async (payload: DashboardUpdateProfilePayload): Promise<DashboardUser> => {
    const { data } = await apiClient.put<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.UPDATE_PROFILE,
      payload
    );
    return data.data;
  },

  /**
   * Upload and update dashboard user avatar.
   */
  uploadAvatar: async (imageFile: File): Promise<string> => {
    const formData = new FormData();
    formData.append('image', imageFile);

    const { data } = await apiClient.post<ApiResponse<{ image: string }>>(
      API_ENDPOINTS.ADMIN_AUTH.UPLOAD_AVATAR,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return data.data.image;
  },

  /**
   * Change dashboard user password.
   */
  changePassword: async (payload: DashboardChangePasswordPayload): Promise<void> => {
    await apiClient.put(
      API_ENDPOINTS.ADMIN_AUTH.CHANGE_PASSWORD,
      payload
    );
  },
};
