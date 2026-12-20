import { imageFields, toFormData, toImageState, translationPayload } from './settings.payload';
import { HOME_SECTION_KEYS } from '@/app/context';
import type { SettingsPayload } from './settings.api';
import {
  ABOUT_SCHEMA, CATEGORIES_SECTION_SCHEMA, HERO_SCHEMA, OFFERS_SECTION_SCHEMA, PRESCRIPTION_SCHEMA, PRODUCTS_SECTION_SCHEMA, TRUST_SCHEMA,
  fieldsPayload, normalizeSection, normalizeSectionsOrder,
  type HomeResponse, type HomeValues, type SectionSchema, type SectionValues,
} from './home.schema';

export const HOME_FIELDS = ['hero', 'hero_image', 'prescription_banner', 'trust_features', 'about', 'about_image',
  'categories_section', 'offers_section', 'products_section', 'sections_order'] as const;

export const emptyHome = (): HomeValues => ({
  hero: normalizeSection(HERO_SCHEMA, {}),
  hero_image: toImageState(null),
  prescription_banner: normalizeSection(PRESCRIPTION_SCHEMA, {}),
  trust_features: normalizeSection(TRUST_SCHEMA, {}),
  about: normalizeSection(ABOUT_SCHEMA, {}),
  about_image: toImageState(null),
  categories_section: normalizeSection(CATEGORIES_SECTION_SCHEMA, {}),
  offers_section: normalizeSection(OFFERS_SECTION_SCHEMA, {}),
  products_section: normalizeSection(PRODUCTS_SECTION_SCHEMA, {}),
  sections_order: [...HOME_SECTION_KEYS],
});

export const homeFromServer = (r: HomeResponse): HomeValues => ({
  hero: normalizeSection(HERO_SCHEMA, r.hero),
  hero_image: toImageState(r.hero_image_url),
  prescription_banner: normalizeSection(PRESCRIPTION_SCHEMA, r.prescription_banner),
  trust_features: normalizeSection(TRUST_SCHEMA, r.trust_features),
  about: normalizeSection(ABOUT_SCHEMA, r.about),
  about_image: toImageState(r.about_image_url),
  categories_section: normalizeSection(CATEGORIES_SECTION_SCHEMA, r.categories_section),
  offers_section: normalizeSection(OFFERS_SECTION_SCHEMA, r.offers_section),
  products_section: normalizeSection(PRODUCTS_SECTION_SCHEMA, r.products_section),
  sections_order: normalizeSectionsOrder(r.sections_order),
});

/**
 * The single request that saves the group. Every section is sent whole (a structured key replaces its
 * stored value; an omitted list is stored as empty). JSON when no image changed, multipart when one did.
 */
export function homePayloads(values: HomeValues, codes: readonly string[]): SettingsPayload {
  const translate = (map: Record<string, string>) => translationPayload(map, codes);
  const section = (schema: SectionSchema, v: SectionValues) => ({ visible: v.visible, ...fieldsPayload(schema, v, translate) });
  const structured = {
    hero: section(HERO_SCHEMA, values.hero),
    prescription_banner: section(PRESCRIPTION_SCHEMA, values.prescription_banner),
    trust_features: section(TRUST_SCHEMA, values.trust_features),
    about: section(ABOUT_SCHEMA, values.about),
    categories_section: section(CATEGORIES_SECTION_SCHEMA, values.categories_section),
    offers_section: section(OFFERS_SECTION_SCHEMA, values.offers_section),
    products_section: section(PRODUCTS_SECTION_SCHEMA, values.products_section),
    sections_order: values.sections_order,
  };
  const images = { ...imageFields('hero_image', values.hero_image), ...imageFields('about_image', values.about_image) };
  return Object.keys(images).length === 0 ? structured : toFormData({ ...structured, ...images });
}
