import { SEO_PAGES, type SeoPageResponse, type TranslationMap } from '../api/settings.types';

export type SeoPageValues = Record<string, { title: TranslationMap; description: TranslationMap }>;

export const emptyPages = (): SeoPageValues =>
  Object.fromEntries(SEO_PAGES.map((page) => [page, { title: {}, description: {} }]));

export const pagesFromServer = (pages: Partial<Record<string, SeoPageResponse>>): SeoPageValues =>
  Object.fromEntries(SEO_PAGES.map((page) => [page, { title: pages[page]?.title ?? {}, description: pages[page]?.description ?? {} }]));
