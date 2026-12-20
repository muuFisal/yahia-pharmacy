import type { ImageState, TranslationMap } from './settings.types';

/** Mirrors `App\Settings\StructuredSchema` field specs (the backend stays the authority on every limit). */
export type FieldSpec =
  | { kind: 't'; max: number }
  | { kind: 's'; max: number }
  | { kind: 'icon' }
  | { kind: 'int'; min: number; max: number }
  /** One of a backend enum's values (`/system/enums/{enumName}`); blank = the storefront default. */
  | { kind: 'in'; enumName: string }
  | { kind: 'list'; max: number; fields: SectionSchema };
export type SectionSchema = Record<string, FieldSpec>;

const t = (max: number): FieldSpec => ({ kind: 't', max });
const s = (max: number): FieldSpec => ({ kind: 's', max });
const icon: FieldSpec = { kind: 'icon' };
const list = (max: number, fields: SectionSchema): FieldSpec => ({ kind: 'list', max, fields });
const int = (min: number, max: number): FieldSpec => ({ kind: 'int', min, max });
const oneOf = (enumName: string): FieldSpec => ({ kind: 'in', enumName });

export const HERO_SCHEMA: SectionSchema = {
  badge: t(60), title_line1: t(80), title_line2: t(80), subtitle: t(300),
  cta_primary_label: t(40), cta_secondary_label: t(40),
  highlights: list(4, { icon, title: t(40), subtitle: t(40) }),
  card_title: t(60), card_description: t(120), trusted_value: s(20), trusted_label: t(40),
};
export const PRESCRIPTION_SCHEMA: SectionSchema = {
  pill: t(40), title: t(100), subtitle: t(300), checks: list(5, { text: t(80) }), cta_label: t(40),
};
export const TRUST_SCHEMA: SectionSchema = {
  items: list(8, { icon, title: t(60), description: t(200) }),
};
export const ABOUT_SCHEMA: SectionSchema = {
  pill: t(40), title: t(120), subtitle: t(300), description: t(2000),
  years_value: s(10), years_title: t(60), years_subtitle: t(80), badge: t(40), cta_label: t(40),
  stats: list(6, { value: s(20), label: t(60) }),
  features: list(6, { icon, title: t(60), description: t(200) }),
};

const catalogSection = (extra: SectionSchema = {}): SectionSchema => ({ pill: t(40), title: t(120), subtitle: t(300), ...extra });
export const CATEGORIES_SECTION_SCHEMA: SectionSchema = catalogSection();
/** How many products a home catalog section shows (`SettingDefinitions`: int 4–24). */
export const SECTION_LIMIT = { min: 4, max: 24 } as const;
export const OFFERS_SECTION_SCHEMA: SectionSchema = catalogSection({ badge: t(40), limit: int(SECTION_LIMIT.min, SECTION_LIMIT.max) });
export const PRODUCTS_SECTION_SCHEMA: SectionSchema = catalogSection({
  cta_label: t(40), limit: int(SECTION_LIMIT.min, SECTION_LIMIT.max), sort: oneOf('product_sorts'),
});

/** Mirrors `SettingDefinitions::HOME_SECTIONS` (default storefront order). */
export const HOME_SECTIONS = [
  'hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'about', 'trust_features',
] as const;
export type HomeSectionKey = (typeof HOME_SECTIONS)[number];

/** Known keys in their stored order (unknown and repeated keys dropped), then any missing ones in default order. */
export function normalizeSectionsOrder(raw: unknown): HomeSectionKey[] {
  const ordered: HomeSectionKey[] = [];
  for (const key of Array.isArray(raw) ? raw : []) {
    const known = HOME_SECTIONS.find((section) => section === key);
    if (known && !ordered.includes(known)) ordered.push(known);
  }
  return [...ordered, ...HOME_SECTIONS.filter((key) => !ordered.includes(key))];
}

/** One section as edited: its `visible` switch plus the schema fields. */
export interface SectionValues {
  visible: boolean;
  [field: string]: unknown;
}

export interface HomeValues {
  hero: SectionValues;
  hero_image: ImageState;
  prescription_banner: SectionValues;
  trust_features: SectionValues;
  about: SectionValues;
  about_image: ImageState;
  categories_section: SectionValues;
  offers_section: SectionValues;
  products_section: SectionValues;
  sections_order: HomeSectionKey[];
}

export type HomeResponse = {
  hero: SectionValues;
  hero_image_url: string | null;
  prescription_banner: SectionValues;
  trust_features: SectionValues;
  about: SectionValues;
  about_image_url: string | null;
  categories_section: SectionValues;
  offers_section: SectionValues;
  products_section: SectionValues;
} & Record<string, unknown>;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A translation map (locale code -> text); same check as `isRecord`, typed for translatable leaves. */
export const isMap = isRecord as (value: unknown) => value is TranslationMap;

/** Complete, typed fields (PHP serialises empty maps as `[]`, empty strings may be null). */
export function normalizeFields(schema: SectionSchema, raw: unknown): Record<string, unknown> {
  const source = isRecord(raw) ? raw : {};
  const out: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(schema)) {
    const value = source[name];
    if (spec.kind === 't') out[name] = isMap(value) ? value : {};
    else if (spec.kind === 'list') out[name] = Array.isArray(value) ? value.map((item) => normalizeFields(spec.fields, item)) : [];
    else if (spec.kind === 'int') out[name] = typeof value === 'number' ? String(value) : typeof value === 'string' ? value : '';
    else out[name] = typeof value === 'string' ? value : '';
  }
  return out;
}

export function normalizeSection(schema: SectionSchema, raw: unknown): SectionValues {
  const visible = isRecord(raw) && typeof raw.visible === 'boolean' ? raw.visible : true;
  return { ...normalizeFields(schema, raw), visible };
}

/** Request shape of fields: every active locale sent (blank included) so clearing works; strings trimmed. */
export function fieldsPayload(
  schema: SectionSchema,
  values: Record<string, unknown>,
  translate: (map: TranslationMap) => TranslationMap,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(schema)) {
    const value = values[name];
    if (spec.kind === 't') out[name] = translate(isMap(value) ? value : {});
    else if (spec.kind === 'list') {
      const items = Array.isArray(value) ? value : [];
      out[name] = items.map((item) => fieldsPayload(spec.fields, isRecord(item) ? item : {}, translate));
    } else if (spec.kind === 'int' || spec.kind === 'in') {
      // blank = unset (null); a non-integer is sent as typed so the backend 422 explains it
      const raw = typeof value === 'string' ? value.trim() : '';
      out[name] = raw === '' ? null : spec.kind === 'int' && /^\d+$/.test(raw) ? Number(raw) : raw;
    } else out[name] = typeof value === 'string' ? value.trim() : '';
  }
  return out;
}
