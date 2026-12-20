import { isRecord } from './home.schema';
import { translationPayload } from './settings.payload';
import { asTranslationMap, type TranslationMap } from './settings.types';

/** Mirrors `App\Settings\MenuLink` (the backend stays the authority: it re-validates every value). */
export const MENU_LINK_TYPES = ['route', 'page', 'url'] as const;
export type MenuLinkType = (typeof MENU_LINK_TYPES)[number];
/** Fixed storefront routes a `route` link may point at (plus `/categories/{slug}`), with their label keys. */
export const MENU_ROUTES = [
  { path: '/', key: 'home' },
  { path: '/products', key: 'products' },
  { path: '/about', key: 'about' },
  { path: '/contact', key: 'contact' },
  { path: '/faq', key: 'faq' },
  { path: '/cart', key: 'cart' },
] as const;
export const CATEGORY_ROUTE_PREFIX = '/categories/';
export const MENU_URL_MAX = 500;
export const HTTPS_PREFIX = 'https://';
export const MAX_HEADER_LINKS = 8;
export const MAX_FOOTER_COLUMNS = 4;
export const MAX_COLUMN_LINKS = 8;
export const MENU_LABEL_MAX = 40;

export const isMenuLinkType = (value: unknown): value is MenuLinkType =>
  MENU_LINK_TYPES.some((type) => type === value);

export interface MenuLinkValues {
  label: TranslationMap;
  /** Kept as stored even when unknown, so the backend 422 lands on the row instead of a silent rewrite. */
  type: string;
  value: string;
  icon: string;
}
export interface FooterColumnValues {
  title: TranslationMap;
  links: MenuLinkValues[];
}
export interface NavigationValues {
  header_links: { visible: boolean; items: MenuLinkValues[] };
  footer_columns: { visible: boolean; items: FooterColumnValues[] };
}
/** `GET /v1/admin/settings/navigation`: every stored link, dead ones included (no `href`). */
export interface NavigationResponse {
  header_links?: unknown;
  footer_columns?: unknown;
}

export const newMenuLink = (): MenuLinkValues => ({ label: {}, type: 'route', value: '', icon: '' });
export const newFooterColumn = (): FooterColumnValues => ({ title: {}, links: [] });

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const visibleOf = (raw: unknown): boolean => (isRecord(raw) && typeof raw.visible === 'boolean' ? raw.visible : true);
const itemsOf = (raw: unknown): Record<string, unknown>[] => (isRecord(raw) ? list(raw.items) : []);

const linkFromServer = (raw: Record<string, unknown>): MenuLinkValues => ({
  label: asTranslationMap(raw.label),
  type: text(raw.type),
  value: text(raw.value),
  icon: text(raw.icon),
});

export const emptyNavigation = (): NavigationValues => ({
  header_links: { visible: true, items: [] },
  footer_columns: { visible: true, items: [] },
});

export const navigationFromServer = (r: NavigationResponse): NavigationValues => ({
  header_links: { visible: visibleOf(r.header_links), items: itemsOf(r.header_links).map(linkFromServer) },
  footer_columns: {
    visible: visibleOf(r.footer_columns),
    items: itemsOf(r.footer_columns).map((column) => ({
      title: asTranslationMap(column.title),
      links: list(column.links).map(linkFromServer),
    })),
  },
});

/**
 * The whole group as JSON. Rows are sent as they are (never filtered) so every 422 index
 * (`header_links.items.{i}.value`) still points at the row the admin sees.
 */
export function navigationPayload(v: NavigationValues, codes: readonly string[]) {
  const link = (l: MenuLinkValues) => ({
    label: translationPayload(l.label, codes),
    type: l.type,
    value: l.value.trim(),
    icon: l.icon.trim(),
  });
  return {
    header_links: { visible: v.header_links.visible, items: v.header_links.items.map(link) },
    footer_columns: {
      visible: v.footer_columns.visible,
      items: v.footer_columns.items.map((column) => ({ title: translationPayload(column.title, codes), links: column.links.map(link) })),
    },
  };
}

/**
 * Whether a 422 key is rendered in place for the current rows. Exact keys only (a stale index after a
 * row was removed, or an unexpected key, falls back to the generic alert instead of being lost);
 * translatable keys also cover their `.{locale}` children.
 */
export function navigationErrorShown(v: NavigationValues): (key: string) => boolean {
  const exact = new Set(['header_links.visible', 'header_links.items', 'footer_columns.visible', 'footer_columns.items']);
  const translatable = new Set<string>();
  const addLink = (base: string) => {
    ['type', 'value', 'icon'].forEach((field) => exact.add(`${base}.${field}`));
    translatable.add(`${base}.label`);
  };
  v.header_links.items.forEach((_, i) => addLink(`header_links.items.${i}`));
  v.footer_columns.items.forEach((column, c) => {
    const base = `footer_columns.items.${c}`;
    exact.add(`${base}.links`);
    translatable.add(`${base}.title`);
    column.links.forEach((_, l) => addLink(`${base}.links.${l}`));
  });
  return (key) => {
    if (exact.has(key) || translatable.has(key)) return true;
    const parent = key.slice(0, key.lastIndexOf('.'));
    return translatable.has(parent);
  };
}
