import type { TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { RecordStatus } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';

/** Admin `PageResource`: full translation maps plus the localized display title. */
export interface ContentPage {
  id: number;
  slug: string;
  /** Storefront path (`/pages/about-us`, or the reserved path of a system page). */
  path: string;
  title: string;
  translations: {
    title: TranslationMap;
    content: TranslationMap;
    meta_title: TranslationMap;
    meta_description: TranslationMap;
  };
  og_image_url: string | null;
  is_published: boolean;
  is_system: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface PageListParams {
  search?: string;
  is_published?: boolean;
  status: RecordStatus;
  page: number;
  per_page: number;
}
