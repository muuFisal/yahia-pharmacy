import { toFormData as buildFormData, toImageState, translationPayload } from '@/features/dashboard/settings/api/settings.payload';
import type { ImageState, TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import { normalizeAmount } from './pricing';
import type { Product, ProductGalleryImage } from '../api/products.types';

export interface ProductFormValues {
  slug: string;
  name: TranslationMap;
  description: TranslationMap;
  active_ingredient: TranslationMap;
  brand: TranslationMap;
  category_id: string;
  /** Money stays a string end to end ("125.00"). */
  price: string;
  compare_at_price: string;
  dosage_form: string;
  target_group: string;
  requires_prescription: boolean;
  in_stock: boolean;
  is_best_seller: boolean;
  is_new: boolean;
  is_active: boolean;
  image: ImageState;
  /** Server-owned, read-only: shown but never sent. */
  sku: string;
  /** Name of the stored category, for when it is no longer selectable (trashed). */
  category_name: string;
  gallery: ProductGalleryImage[];
}

export const EMPTY_PRODUCT: ProductFormValues = {
  slug: '',
  name: {},
  description: {},
  active_ingredient: {},
  brand: {},
  category_id: '',
  price: '',
  compare_at_price: '',
  dosage_form: '',
  target_group: '',
  requires_prescription: false,
  in_stock: true,
  is_best_seller: false,
  is_new: false,
  is_active: true,
  image: toImageState(null),
  sku: '',
  category_name: '',
  gallery: [],
};

export const fromProduct = (product: Product): ProductFormValues => ({
  slug: product.slug,
  name: product.translations.name,
  description: product.translations.description,
  active_ingredient: product.translations.active_ingredient,
  brand: product.translations.brand,
  category_id: String(product.category_id),
  price: product.price,
  compare_at_price: product.compare_at_price ?? '',
  dosage_form: product.dosage_form.value,
  target_group: product.target_group.value,
  requires_prescription: product.requires_prescription,
  in_stock: product.in_stock,
  is_best_seller: product.is_best_seller,
  is_new: product.is_new,
  is_active: product.is_active,
  image: toImageState(product.image_url),
  sku: product.sku,
  category_name: product.category?.name ?? '',
  gallery: product.gallery ?? [],
});

/**
 * Multipart body: full locale maps (blank locales included so clearing works). An empty `compare_at_price`
 * is sent on purpose: on update it clears the stored original price.
 */
export function toFormData(values: ProductFormValues, codes: readonly string[]): FormData {
  return buildFormData({
    slug: values.slug.trim(),
    name: translationPayload(values.name, codes),
    description: translationPayload(values.description, codes),
    active_ingredient: translationPayload(values.active_ingredient, codes),
    brand: translationPayload(values.brand, codes),
    category_id: values.category_id,
    price: normalizeAmount(values.price),
    compare_at_price: normalizeAmount(values.compare_at_price),
    dosage_form: values.dosage_form,
    target_group: values.target_group,
    requires_prescription: values.requires_prescription,
    in_stock: values.in_stock,
    is_best_seller: values.is_best_seller,
    is_new: values.is_new,
    is_active: values.is_active,
    ...(values.image.file ? { image: values.image.file } : values.image.remove ? { remove_image: true } : {}),
  });
}
