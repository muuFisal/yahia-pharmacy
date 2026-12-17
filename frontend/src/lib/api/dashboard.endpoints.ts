/**
 * Admin API endpoints.
 * Only the auth group lives here for now; later phases add their own groups.
 * Every path sits under /v1/admin/ so the client can attach the admin Bearer token.
 */
export const ADMIN_AUTH_ENDPOINTS = {
  /** POST — Login admin/staff */
  LOGIN: '/v1/admin/auth/login',
  /** POST — Logout admin user */
  LOGOUT: '/v1/admin/auth/logout',
  /** GET  — Current admin user (profile, roles, permissions) */
  ME: '/v1/admin/auth/me',
  /** POST — Refresh the access token */
  REFRESH: '/v1/admin/auth/refresh',
  /** POST — Request a password-reset OTP */
  FORGOT_PASSWORD: '/v1/admin/auth/forgot-password',
  /** POST — Verify the password-reset OTP */
  VERIFY_OTP: '/v1/admin/auth/verify-otp',
  /** POST — Resend the password-reset OTP */
  RESEND_OTP: '/v1/admin/auth/resend-otp',
  /** POST — Reset password after OTP verification */
  RESET_PASSWORD: '/v1/admin/auth/reset-password',
  /** PUT  — Change password */
  CHANGE_PASSWORD: '/v1/admin/auth/change-password',
  /** PUT  — Update profile */
  UPDATE_PROFILE: '/v1/admin/auth/profile',
  /** POST — Upload avatar */
  UPLOAD_AVATAR: '/v1/admin/auth/avatar',
} as const;
