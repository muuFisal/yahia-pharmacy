import type {
  FooterColumn,
  HomeCatalogSectionContent,
  HomeSectionKey,
  MenuLink,
  StorefrontSettings,
} from '@/app/context';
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

/** Every home section in its structural default order (used when the backend sends no `sections_order`). */
export const HOME_SECTION_KEYS: readonly HomeSectionKey[] = [
  'hero',
  'categories_section',
  'offers_section',
  'prescription_banner',
  'products_section',
  'about',
  'trust_features',
];

const isSectionKey = (value: unknown): value is HomeSectionKey =>
  typeof value === 'string' && (HOME_SECTION_KEYS as readonly string[]).includes(value);

/** Known keys only, each once, in the order sent; missing known keys are appended (as the backend completes it). */
function mapSectionsOrder(raw: unknown): HomeSectionKey[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const order: HomeSectionKey[] = [];
  for (const key of raw) {
    if (isSectionKey(key) && !order.includes(key)) order.push(key);
  }
  return [...order, ...HOME_SECTION_KEYS.filter((key) => !order.includes(key))];
}

/** A positive whole number, otherwise undefined. */
const count = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined;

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

  const order = mapSectionsOrder(raw.sections_order);
  if (order) home.sectionsOrder = order;

  return home;
}

/**
 * Site paths only (`/x`, never `//host` or a backslash trick); external links only as absolute https URLs.
 * Anything else is dropped: a menu never renders an unsafe or non-https href.
 */
function safeHref(type: MenuLink['type'], href: string | undefined): string | undefined {
  if (!href) return undefined;
  if (type !== 'url') return /^\/(?![/\\])/.test(href) && !href.includes('\\') ? href : undefined;
  try {
    return new URL(href).protocol === 'https:' ? href : undefined;
  } catch {
    return undefined;
  }
}

function mapMenuLink(item: Record<string, unknown>): MenuLink | null {
  const label = text(item.label);
  const type = item.type === 'route' || item.type === 'page' || item.type === 'url' ? item.type : undefined;
  if (!label || !type) return null;
  const href = safeHref(type, text(item.href));
  if (!href) return null;
  const iconName = text(item.icon);
  return { label, type, href, icon: iconName && /^[a-z][a-z0-9_]*$/.test(iconName) ? iconName : undefined };
}

function mapNavigation(raw: StorefrontSettingsResponse['navigation']): StorefrontSettings['navigation'] {
  if (!isRecord(raw)) return undefined;
  const header = isRecord(raw.header_links) ? raw.header_links : {};
  const footer = isRecord(raw.footer_columns) ? raw.footer_columns : {};
  const footerColumns: FooterColumn[] = visibleFlag(footer.visible)
    ? mapList(footer.items, (column) => {
        const links = mapList(column.links, mapMenuLink);
        // A column whose links were all dropped is hidden.
        return links.length > 0 ? { title: text(column.title), links } : null;
      })
    : [];
  return {
    headerLinks: visibleFlag(header.visible) ? mapList(header.items, mapMenuLink) : [],
    footerColumns,
  };
}

function mapMessaging(raw: StorefrontSettingsResponse['messaging']): StorefrontSettings['messaging'] {
  if (!isRecord(raw)) return undefined;
  return {
    prescription: text(raw.prescription_message_display),
    consultation: text(raw.consultation_message_display),
    contactGreeting: text(raw.contact_greeting_display),
    orderGreeting: text(raw.order_greeting_display),
    orderPrescriptionLine: text(raw.order_prescription_line_display),
    floatingLabel: text(raw.floating_label_display),
  };
}

function mapPrivacy(raw: StorefrontSettingsResponse['privacy']): StorefrontSettings['privacy'] {
  if (!isRecord(raw)) return undefined;
  return {
    consentEnabled: raw.consent_enabled === true,
    text: text(raw.consent_text_display),
    acceptLabel: text(raw.accept_label_display),
    declineLabel: text(raw.decline_label_display),
    // Same site-path rule as menu links: `/x` only, never `//host`, a backslash trick or a scheme.
    policyPath: safeHref('page', text(raw.policy_path)),
  };
}

function mapCatalogSection(section: Record<string, unknown>): HomeCatalogSectionContent {
  return {
    visible: visibleFlag(section.visible),
    pill: text(section.pill),
    title: text(section.title),
    subtitle: text(section.subtitle),
    badge: text(section.badge),
    ctaLabel: text(section.cta_label),
    limit: count(section.limit),
    sort: text(section.sort),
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
    logoIcon: text(identity?.logo_icon_url),
    favicon: text(identity?.favicon_url),
    footerCredit: text(identity?.footer_credit_display),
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
    contactPage: contact
      ? {
          title: text(contact.page_title_display),
          subtitle: text(contact.page_subtitle_display),
          whatsappCardTitle: text(contact.whatsapp_card_title_display),
          whatsappCardSubtitle: text(contact.whatsapp_card_subtitle_display),
        }
      : undefined,
    metaDescription: text(api?.seo?.default_description_display),
    seo: mapSeo(api?.seo),
    ordersWhatsappPhone: text(platform?.orders_whatsapp_phone) ?? null,
    ordersEnabled: typeof platform?.orders_enabled === 'boolean' ? platform.orders_enabled : undefined,
    ordersDisabledMessage: text(platform?.orders_disabled_message_display),
    currencyLabel: text(platform?.currency_label_display),
    currencyCode: /^[A-Z]{3}$/.test(text(platform?.currency_code) ?? '') ? text(platform?.currency_code) : undefined,
    businessTimezone: text(platform?.business_timezone),
    deliveryNote: text(platform?.delivery_note_display),
    estimateNote: text(platform?.estimate_note_display),
    stockLabel: text(platform?.stock_label_display),
    defaultDeliveryFee: amount(platform?.default_delivery_fee),
    minOrderAmount: amount(platform?.min_order_amount),
    announcementEnabled: typeof announcement?.enabled === 'boolean' ? announcement.enabled : undefined,
    announcementItems: items,
    home: mapHome(api?.home),
    navigation: mapNavigation(api?.navigation),
    messaging: mapMessaging(api?.messaging),
    privacy: mapPrivacy(api?.privacy),
  };
}
