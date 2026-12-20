import { toFormData, toImageState, translationPayload } from '@/features/dashboard/settings/api/settings.payload';
import type { ImageState, TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { Category } from '../api/categories.types';

export interface CategoryFormValues {
  slug: string;
  name: TranslationMap;
  description: TranslationMap;
  image: ImageState;
  is_active: boolean;
  sort_order: string;
}

export const EMPTY_CATEGORY: CategoryFormValues = {
  slug: '',
  name: {},
  description: {},
  image: toImageState(null),
  is_active: true,
  sort_order: '0',
};

export const toCategoryValues = (category: Category): CategoryFormValues => ({
  slug: category.slug,
  name: category.translations.name,
  description: category.translations.description,
  image: toImageState(category.image_url),
  is_active: category.is_active,
  sort_order: String(category.sort_order),
});

/** Full locale maps always (blank locales included so clearing works). The backend names the removal flag `remove_image`. */
export function toCategoryPayload(values: CategoryFormValues, codes: readonly string[]): FormData {
  const order = Number.parseInt(values.sort_order, 10);
  return toFormData({
    slug: values.slug.trim(),
    name: translationPayload(values.name, codes),
    description: translationPayload(values.description, codes),
    is_active: values.is_active,
    sort_order: Number.isNaN(order) ? 0 : order,
    ...(values.image.file ? { image: values.image.file } : values.image.remove ? { remove_image: true } : {}),
  });
}
