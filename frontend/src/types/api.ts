/**
 * Shared API response types.
 *
 * Matches standard backend ApiResponse format.
 */

// ── Pagination ──────────────────────────────────────────────────
export interface Pagination {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
}

/** A page of records plus its pagination block (what list API modules return). */
export interface PagedResult<T> {
  items: T[];
  pagination: Pagination;
}

// ── Generic response envelope ───────────────────────────────────
export interface ApiResponse<T> {
  status: boolean;
  code: number | string;
  message: string;
  data: T;
  pagination?: Pagination;
}

// ── Error response ──────────────────────────────────────────────
export interface ApiErrorBody {
  status: false;
  code: number | string;
  message: string;
  /** Validation errors keyed by field name */
  errors?: Record<string, string[]>;
}

// ── Dashboard Auth types (mirror backend AdminProfileResource) ──
export interface DashboardRole {
  id: number;
  name: string;
  display_name: string | null;
}

export interface DashboardUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  locale: string;
  is_super_admin: boolean;
  roles: DashboardRole[];
  permissions: string[];
  last_login_at: string | null;
}

export interface DashboardLoginRequest {
  email: string;
  password: string;
}

/** Body of every endpoint that signs an admin in (login, refresh, change-password, accept-invitation). */
export interface DashboardSession {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  admin: DashboardUser;
}

export type DashboardLoginResponse = DashboardSession;

export interface DashboardVerifyOtpResponse {
  reset_token: string;
}

export interface DashboardResetPasswordPayload {
  email: string;
  reset_token: string;
  password: string;
  password_confirmation: string;
}

export interface DashboardAcceptInvitationPayload {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}

export interface DashboardUpdateProfilePayload {
  name: string;
  phone?: string | null;
  locale?: string;
}

export interface DashboardChangePasswordPayload {
  current_password: string;
  password: string;
  password_confirmation: string;
}
