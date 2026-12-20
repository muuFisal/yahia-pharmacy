import type { TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { RecordStatus } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';

export interface ProductEnumValue {
  value: string;
  label: string;
}

export interface ProductGalleryImage {
  id: number;
  url: string | null;
  sort_order: number;
}

/** Admin `ProductResource`. Money fields are strings ("125.00"), never numbers. */
export interface Product {
  id: number;
  sku: string;
  slug: string;
  path: string;
  name: string;
  brand: string | null;
  translations: {
    name: TranslationMap;
    description: TranslationMap;
    active_ingredient: TranslationMap;
    brand: TranslationMap;
  };
  category?: { id: number; slug: string; name: string; deleted_at: string | null };
  category_id: number;
  price: string;
  compare_at_price: string | null;
  discount_percent: number | null;
  is_offer: boolean;
  dosage_form: ProductEnumValue;
  target_group: ProductEnumValue;
  requires_prescription: boolean;
  in_stock: boolean;
  is_best_seller: boolean;
  is_new: boolean;
  is_active: boolean;
  image_url: string | null;
  images_count?: number;
  /** Present on the detail endpoint only. */
  gallery?: ProductGalleryImage[];
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

/** `GET /admin/catalog/products/metrics` */
export interface ProductMetrics {
  total: number;
  active: number;
  out_of_stock: number;
  on_offer: number;
  requires_prescription: number;
}

/** A tri-state filter: '' = any, '1' = yes, '0' = no. */
export type TriState = '' | '1' | '0';

export interface ProductFilters {
  search: string;
  category_id: string;
  is_active: TriState;
  in_stock: TriState;
  offers: '' | '1';
}

export const NO_FILTERS: ProductFilters = { search: '', category_id: '', is_active: '', in_stock: '', offers: '' };

export interface ProductListParams {
  status: RecordStatus;
  page: number;
  filters: ProductFilters;
}
