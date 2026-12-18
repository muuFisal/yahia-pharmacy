/** Mirrors backend RoleResource / PermissionGroupResource. */
export type TranslationMap = Record<string, string>;

export interface Role {
  id: number;
  name: string;
  display_name: string | null;
  description: string | null;
  translations: {
    display_name: TranslationMap;
    description: TranslationMap;
  };
  is_system: boolean;
  is_super_admin: boolean;
  admins_count: number;
  permission_names: string[];
  created_at: string | null;
  deleted_at: string | null;
}

export interface RoleListParams {
  search?: string;
  status?: 'active' | 'trashed';
  page?: number;
  per_page?: number;
}

export interface RolePayload {
  display_name: TranslationMap;
  description: TranslationMap;
  permission_names: string[];
}

export interface PermissionItem {
  name: string;
  label: string | null;
}

export interface PermissionGroup {
  group: string;
  group_label: string;
  permissions: PermissionItem[];
}
