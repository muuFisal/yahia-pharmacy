/** Mirrors backend StaffResource. */
export type StaffStatus = 'active' | 'invited' | 'inactive';

export interface StaffRoleRef {
  id: number;
  display_name: string | null;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  locale: string;
  is_active: boolean;
  is_super_admin: boolean;
  /** True once the invitation was accepted (backend password_set_at); independent of `status`. */
  email_locked: boolean;
  status: StaffStatus;
  status_label: string;
  roles: StaffRoleRef[];
  last_login_at: string | null;
  created_at: string | null;
  deleted_at: string | null;
}

export interface StaffListParams {
  search?: string;
  role_id?: number;
  is_active?: boolean;
  status?: 'active' | 'trashed';
  page?: number;
  per_page?: number;
}

/** Body of POST/PUT /staff (email is ignored by the backend once the account is locked). */
export interface StaffPayload {
  name: string;
  email?: string;
  phone: string | null;
  is_active: boolean;
  /** Omitted on update when the editor cannot list roles. */
  role_ids?: number[];
}
