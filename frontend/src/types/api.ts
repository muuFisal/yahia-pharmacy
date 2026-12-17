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

// ── Dashboard Auth types ───────────────────────────────────────
export interface DashboardUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  image?: string | null;
  status?: boolean;
  roles: string[];
  permissions: string[];
  created_at?: string;
}

export interface DashboardLoginRequest {
  email: string;
  password: string;
}

export interface DashboardLoginResponse {
  user: DashboardUser;
  token: string;
}

export interface DashboardResetPasswordPayload {
  email: string;
  password: string;
  password_confirmation: string;
}

export interface DashboardUpdateProfilePayload {
  name: string;
  email: string;
  phone?: string;
}

export interface DashboardChangePasswordPayload {
  current_password: string;
  new_password: string;
}
