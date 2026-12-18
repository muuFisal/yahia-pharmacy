import type { TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { RecordStatus } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';

/** Admin `FaqResource`. */
export interface Faq {
  id: number;
  faq_category_id: number | null;
  category_name?: string | null;
  question: string;
  translations: { question: TranslationMap; answer: TranslationMap };
  is_active: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

/** Admin `FaqCategoryResource`. */
export interface FaqCategory {
  id: number;
  name: string;
  translations: { name: TranslationMap };
  is_active: boolean;
  sort_order: number;
  faqs_count: number;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface FaqListParams {
  search?: string;
  /** A category id, or `none` for the uncategorized FAQs (sent to the API as `faq_category_id=none`). */
  category?: string;
  status: RecordStatus;
  page: number;
  per_page: number;
}

export interface FaqCategoryListParams {
  search?: string;
  status: RecordStatus;
  page: number;
  per_page: number;
}

/** Body of a create / update: full locale maps. */
export interface FaqBody {
  faq_category_id: number | null;
  question: Record<string, string>;
  answer: Record<string, string>;
  is_active: boolean;
}

export interface FaqCategoryBody {
  name: Record<string, string>;
  is_active: boolean;
}
