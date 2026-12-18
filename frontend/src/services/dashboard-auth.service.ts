import { apiClient, API_ENDPOINTS } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { authStorage } from '@/lib/auth/authStorage';
import { markSessionEnded, markSessionStarted } from '@/lib/auth/session';
import type {
  ApiResponse,
  DashboardUser,
  DashboardLoginRequest,
  DashboardSession,
  DashboardVerifyOtpResponse,
  DashboardAcceptInvitationPayload,
  DashboardResetPasswordPayload,
  DashboardUpdateProfilePayload,
  DashboardChangePasswordPayload,
} from '@/types/api';

/**
 * Dashboard Authentication service — handles admin/staff dashboard API calls.
 */
export const DashboardAuthService = {
  /**
   * Login with email & password. The access token is kept in memory only; the refresh
   * token is an HttpOnly cookie set by the server. Failures are rethrown as ApiError.
   */
  login: async (credentials: DashboardLoginRequest): Promise<DashboardSession> => {
    try {
      const { data } = await apiClient.post<ApiResponse<DashboardSession>>(
        API_ENDPOINTS.ADMIN_AUTH.LOGIN,
        credentials,
      );
      authStorage.setAccessToken(data.data.access_token);
      markSessionStarted();
      return data.data;
    } catch (e) {
      throw toApiError(e);
    }
  },

  /**
   * Logout — revokes the session server-side (bearer and/or refresh cookie) and drops
   * the cookie. Local auth state is always cleared, even if the request fails.
   */
  logout: async (): Promise<void> => {
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN_AUTH.LOGOUT);
    } catch {
      // Ignore: the local token is dropped below regardless.
    } finally {
      authStorage.clear();
      markSessionEnded();
    }
  },

  /** Get the currently authenticated dashboard user. Rejects on any failure. */
  getMe: async (): Promise<DashboardUser> => {
    const { data } = await apiClient.get<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.ME,
    );
    return data.data;
  },

  /** Whether an in-memory admin token exists */
  isAuthenticated: (): boolean => authStorage.getAccessToken() !== null,

  /** Request a password reset OTP by email. */
  forgotPassword: async (email: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.FORGOT_PASSWORD,
      { email },
    );
    return data.message;
  },

  /** Verify the forgot-password OTP; returns the one-time reset token. */
  forgotVerifyOtp: async (email: string, code: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<DashboardVerifyOtpResponse>>(
      API_ENDPOINTS.ADMIN_AUTH.VERIFY_OTP,
      { email, code },
    );
    return data.data.reset_token;
  },

  /** Resend forgot password OTP code. */
  forgotResendOtp: async (email: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.RESEND_OTP,
      { email },
    );
    return data.message;
  },

  /** Reset password with the token from verify-otp. Does not sign in. */
  resetPassword: async (payload: DashboardResetPasswordPayload): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.ADMIN_AUTH.RESET_PASSWORD,
      payload,
    );
    return data.message;
  },

  /** Accept a staff invitation; signs the new admin in. */
  acceptInvitation: async (payload: DashboardAcceptInvitationPayload): Promise<DashboardSession> => {
    const { data } = await apiClient.post<ApiResponse<DashboardSession>>(
      API_ENDPOINTS.ADMIN_AUTH.ACCEPT_INVITATION,
      payload,
    );
    authStorage.setAccessToken(data.data.access_token);
    markSessionStarted();
    return data.data;
  },

  /** Update dashboard user profile. */
  updateProfile: async (payload: DashboardUpdateProfilePayload): Promise<DashboardUser> => {
    const { data } = await apiClient.put<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.UPDATE_PROFILE,
      payload,
    );
    return data.data;
  },

  /** Upload the avatar; returns the updated profile. */
  uploadAvatar: async (imageFile: File): Promise<DashboardUser> => {
    const formData = new FormData();
    formData.append('avatar', imageFile);

    const { data } = await apiClient.post<ApiResponse<DashboardUser>>(
      API_ENDPOINTS.ADMIN_AUTH.UPLOAD_AVATAR,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data.data;
  },

  /** Change password. The backend revokes other sessions and re-issues this one. */
  changePassword: async (payload: DashboardChangePasswordPayload): Promise<DashboardSession> => {
    const { data } = await apiClient.post<ApiResponse<DashboardSession>>(
      API_ENDPOINTS.ADMIN_AUTH.CHANGE_PASSWORD,
      payload,
    );
    authStorage.setAccessToken(data.data.access_token);
    return data.data;
  },
};
