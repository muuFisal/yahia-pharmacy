import type { HomeCatalogSectionContent, StorefrontSettings } from '@/app/context';
import { SETTINGS_COLOR_KEYS } from '@/lib/settingsColors';
import type { StorefrontSettingsResponse } from './storefrontSettings.types';

type Colors = NonNullable<StorefrontSettings['colors']>;
type SocialLinks = NonNullable<StorefrontSettings['socialLinks']>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A non-blank string, otherwise undefined (so the frontend default applies). */
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

const amount = (value: unknown): number | undefined => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

function mapColors(raw: unknown): Colors | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Colors = {};
  for (const mode of ['light', 'dark'] as const) {
    const set = raw[mode];
    if (!isRecord(set)) continue;
    const picked: Record<string, string> = {};
    for (const key of SETTINGS_COLOR_KEYS) {
      const value = text(set[key]);
      if (value) picked[key] = value;
    }
    out[mode] = picked;
  }
  return out.light || out.dark ? out : undefined;
}

function mapSocial(raw: unknown): SocialLinks | undefined {
  if (!isRecord(raw)) return undefined;
  return {
    facebook: text(raw.facebook) ?? null,
    instagram: text(raw.instagram) ?? null,
    tiktok: text(raw.tiktok) ?? null,
    youtube: text(raw.youtube) ?? null,
    xUrl: text(raw.x) ?? null,
    linkedin: text(raw.linkedin) ?? null,
    whatsapp: text(raw.whatsapp) ?? null,
  };
}

function mapSeo(seo: StorefrontSettingsResponse['seo']): StorefrontSettings['seo'] {
  if (!seo) return undefined;
  const pages: NonNullable<StorefrontSettings['seo']>['pages'] = {};
  if (isRecord(seo.pages_display)) {
    for (const [page, fields] of Object.entries(seo.pages_display)) {
      if (!isRecord(fields)) continue;
      pages[page] = { title: text(fields.title), description: text(fields.description) };
    }
  }
  return {
    titleTemplate: text(seo.title_template_display),
    defaultTitle: text(seo.default_title_display),
    defaultDescription: text(seo.default_description_display),
    ogImage: text(seo.og_image_url),
    pages,
    googleAnalyticsId: text(seo.google_analytics_id),
    searchConsoleVerification: text(seo.search_console_verification),
  };
}

/** Material Symbols names are lowercase snake_case; anything else gets a neutral default. */
const icon = (value: unknown): string => {
  const name = text(value);
  return name && /^[a-z][a-z0-9_]*$/.test(name) ? name : 'check_circle';
};

/** `visible` defaults to true unless the backend explicitly says false. */
const visibleFlag = (value: unknown): boolean => value !== false;

/** Maps a list of records, dropping non-records and entries the picker rejects (returns null). */
function mapList<T>(raw: unknown, pick: (item: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const mapped = pick(item);
    if (mapped !== null) out.push(mapped);
  }
  return out;
}

type HomeSettings = NonNullable<StorefrontSettings['home']>;

/** Maps the `home` group; a missing group stays undefined so sections use their neutral fallback. */
function mapHome(raw: StorefrontSettingsResponse['home']): HomeSettings | undefined {
  if (!isRecord(raw)) return undefined;
  const home: HomeSettings = {
    heroImageUrl: text(raw.hero_image_url),
    aboutImageUrl: text(raw.about_image_url),
  };

  const hero = raw.hero;
  if (isRecord(hero)) {
    home.hero = {
      visible: visibleFlag(hero.visible),
      badge: text(hero.badge),
      titleLine1: text(hero.title_line1),
      titleLine2: text(hero.title_line2),
      subtitle: text(hero.subtitle),
      ctaPrimaryLabel: text(hero.cta_primary_label),
      ctaSecondaryLabel: text(hero.cta_secondary_label),
      highlights: mapList(hero.highlights, (item) => {
        const title = text(item.title);
        const subtitle = text(item.subtitle);
        return title || subtitle ? { icon: icon(item.icon), title, subtitle } : null;
      }),
      cardTitle: text(hero.card_title),
      cardDescription: text(hero.card_description),
      trustedValue: text(hero.trusted_value),
      trustedLabel: text(hero.trusted_label),
    };
  }

  const banner = raw.prescription_banner;
  if (isRecord(banner)) {
    home.prescriptionBanner = {
      visible: visibleFlag(banner.visible),
      pill: text(banner.pill),
      title: text(banner.title),
      subtitle: text(banner.subtitle),
      checks: mapList(banner.checks, (item) => text(item.text) ?? null),
      ctaLabel: text(banner.cta_label),
    };
  }

  const trust = raw.trust_features;
  if (isRecord(trust)) {
    home.trustFeatures = {
      visible: visibleFlag(trust.visible),
      items: mapList(trust.items, (item) => {
        const title = text(item.title);
        const description = text(item.description);
        return title || description ? { icon: icon(item.icon), title, description } : null;
      }),
    };
  }

  const about = raw.about;
  if (isRecord(about)) {
    home.about = {
      visible: visibleFlag(about.visible),
      pill: text(about.pill),
      title: text(about.title),
      subtitle: text(about.subtitle),
      description: text(about.description),
      yearsValue: text(about.years_value),
      yearsTitle: text(about.years_title),
      yearsSubtitle: text(about.years_subtitle),
      badge: text(about.badge),
      ctaLabel: text(about.cta_label),
      stats: mapList(about.stats, (item) => {
        const value = text(item.value);
        const label = text(item.label);
        return value || label ? { value, label } : null;
      }),
      features: mapList(about.features, (item) => {
        const title = text(item.title);
        const description = text(item.description);
        return title || description ? { icon: icon(item.icon), title, description } : null;
      }),
    };
  }

  const categories = raw.categories_section;
  if (isRecord(categories)) home.categoriesSection = mapCatalogSection(categories);
  const offers = raw.offers_section;
  if (isRecord(offers)) home.offersSection = mapCatalogSection(offers);
  const products = raw.products_section;
  if (isRecord(products)) home.productsSection = mapCatalogSection(products);

  return home;
}

function mapCatalogSection(section: Record<string, unknown>): HomeCatalogSectionContent {
  return {
    visible: visibleFlag(section.visible),
    pill: text(section.pill),
    title: text(section.title),
    subtitle: text(section.subtitle),
    badge: text(section.badge),
    ctaLabel: text(section.cta_label),
  };
}

/**
 * Pure mapper: public API payload -> the `StorefrontSettings` the storefront consumes.
 * Missing groups or fields come out as `undefined` so frontend defaults apply.
 */
export function mapStorefrontSettings(api: StorefrontSettingsResponse | null | undefined): StorefrontSettings {
  const identity = api?.identity;
  const contact = api?.contact;
  const platform = api?.platform;
  const announcement = api?.announcement;
  const phones = Array.isArray(contact?.phones)
    ? contact.phones.map((phone) => text(phone)).filter((phone): phone is string => phone !== undefined)
    : [];
  const items = Array.isArray(announcement?.items_display)
    ? announcement.items_display.map((item) => text(item)).filter((item): item is string => item !== undefined)
    : [];

  return {
    brandName: text(identity?.brand_name_display),
    shortDescription: text(identity?.short_description_display),
    tagline: text(identity?.tagline_display),
    logo: text(identity?.logo_light_url),
    logoDark: text(identity?.logo_dark_url),
    favicon: text(identity?.favicon_url),
    colors: mapColors(identity?.colors),
    fontFamily: text(identity?.font),
    roundness: text(identity?.roundness),
    contactEmail: text(contact?.email),
    contactPhone: phones[0],
    contactPhones: phones,
    address: text(contact?.address_display),
    mapUrl: text(contact?.map_url),
    workingHours: text(contact?.working_hours_display),
    socialLinks: mapSocial(contact?.social),
    metaDescription: text(api?.seo?.default_description_display),
    seo: mapSeo(api?.seo),
    ordersWhatsappPhone: text(platform?.orders_whatsapp_phone) ?? null,
    ordersEnabled: typeof platform?.orders_enabled === 'boolean' ? platform.orders_enabled : undefined,
    ordersDisabledMessage: text(platform?.orders_disabled_message_display),
    currencyLabel: text(platform?.currency_label_display),
    defaultDeliveryFee: amount(platform?.default_delivery_fee),
    minOrderAmount: amount(platform?.min_order_amount),
    announcementEnabled: typeof announcement?.enabled === 'boolean' ? announcement.enabled : undefined,
    announcementItems: items,
    home: mapHome(api?.home),
  };
}
