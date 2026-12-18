import { imageFields, toFormData, toImageState, translationPayload } from '@/features/dashboard/settings/api/settings.payload';
import type { ImageState, TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { ContentPage } from '../api/pages.types';

export interface PageFormValues {
  slug: string;
  title: TranslationMap;
  content: TranslationMap;
  meta_title: TranslationMap;
  meta_description: TranslationMap;
  is_published: boolean;
  sort_order: string;
  og_image: ImageState;
  is_system: boolean;
  /** Storefront path as stored (empty while creating). */
  path: string;
}

export const EMPTY_PAGE: PageFormValues = {
  slug: '',
  title: {},
  content: {},
  meta_title: {},
  meta_description: {},
  is_published: false,
  sort_order: '0',
  og_image: toImageState(null),
  is_system: false,
  path: '',
};

export const toPageValues = (page: ContentPage): PageFormValues => ({
  slug: page.slug,
  title: page.translations.title,
  content: page.translations.content,
  meta_title: page.translations.meta_title,
  meta_description: page.translations.meta_description,
  is_published: page.is_published,
  sort_order: String(page.sort_order),
  og_image: toImageState(page.og_image_url),
  is_system: page.is_system,
  path: page.path,
});

/** Full locale maps always; the slug of a system page is never sent (the server keeps it fixed). */
export function toPagePayload(values: PageFormValues, codes: readonly string[]): FormData {
  const order = Number.parseInt(values.sort_order, 10);
  return toFormData({
    ...(values.is_system ? {} : { slug: values.slug.trim() }),
    title: translationPayload(values.title, codes),
    content: translationPayload(values.content, codes),
    meta_title: translationPayload(values.meta_title, codes),
    meta_description: translationPayload(values.meta_description, codes),
    is_published: values.is_published,
    sort_order: Number.isNaN(order) ? 0 : order,
    ...imageFields('og_image', values.og_image),
  });
}

/** Lowercase ASCII with hyphens (accents folded); Arabic-only titles yield an empty suggestion. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}
