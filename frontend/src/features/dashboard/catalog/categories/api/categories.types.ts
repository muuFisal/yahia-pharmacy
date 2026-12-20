import type { TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { RecordStatus } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';

/** Admin `CategoryResource`. */
export interface Category {
  id: number;
  slug: string;
  path: string;
  name: string;
  translations: { name: TranslationMap; description: TranslationMap };
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  /** Storefront-visible products of the category. */
  products_count: number;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface CategoryListParams {
  search?: string;
  status: RecordStatus;
}
