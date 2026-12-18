import { imageFields, toFormData, toImageState, translationPayload } from './settings.payload';
import type { SettingsPayload } from './settings.api';
import {
  ABOUT_SCHEMA, HERO_SCHEMA, PRESCRIPTION_SCHEMA, TRUST_SCHEMA,
  fieldsPayload, normalizeSection,
  type HomeResponse, type HomeValues, type SectionSchema, type SectionValues,
} from './home.schema';

export const HOME_FIELDS = ['hero', 'hero_image', 'prescription_banner', 'trust_features', 'about', 'about_image'] as const;

export const emptyHome = (): HomeValues => ({
  hero: normalizeSection(HERO_SCHEMA, {}),
  hero_image: toImageState(null),
  prescription_banner: normalizeSection(PRESCRIPTION_SCHEMA, {}),
  trust_features: normalizeSection(TRUST_SCHEMA, {}),
  about: normalizeSection(ABOUT_SCHEMA, {}),
  about_image: toImageState(null),
});

export const homeFromServer = (r: HomeResponse): HomeValues => ({
  hero: normalizeSection(HERO_SCHEMA, r.hero),
  hero_image: toImageState(r.hero_image_url),
  prescription_banner: normalizeSection(PRESCRIPTION_SCHEMA, r.prescription_banner),
  trust_features: normalizeSection(TRUST_SCHEMA, r.trust_features),
  about: normalizeSection(ABOUT_SCHEMA, r.about),
  about_image: toImageState(r.about_image_url),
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
  };
  const images = { ...imageFields('hero_image', values.hero_image), ...imageFields('about_image', values.about_image) };
  return Object.keys(images).length === 0 ? structured : toFormData({ ...structured, ...images });
}
