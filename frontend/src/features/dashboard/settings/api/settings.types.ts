import { PERMISSIONS, type PermissionKey } from '@/config/permissions';
import type { SettingsColorKey } from '@/lib/settingsColors';

export const SETTING_GROUPS = ['identity', 'contact', 'home', 'navigation', 'messaging', 'privacy', 'seo', 'platform', 'announcement'] as const;
export type SettingGroup = (typeof SETTING_GROUPS)[number];

export const isSettingGroup = (value: string | undefined): value is SettingGroup =>
  SETTING_GROUPS.some((group) => group === value);

/** Permission pair per group (mirrors backend `settings.{group}.{view|update}`). */
export const GROUP_PERMISSIONS: Record<SettingGroup, { view: PermissionKey; update: PermissionKey }> = {
  identity: { view: PERMISSIONS.SETTINGS.IDENTITY_VIEW, update: PERMISSIONS.SETTINGS.IDENTITY_UPDATE },
  contact: { view: PERMISSIONS.SETTINGS.CONTACT_VIEW, update: PERMISSIONS.SETTINGS.CONTACT_UPDATE },
  home: { view: PERMISSIONS.SETTINGS.HOME_VIEW, update: PERMISSIONS.SETTINGS.HOME_UPDATE },
  seo: { view: PERMISSIONS.SETTINGS.SEO_VIEW, update: PERMISSIONS.SETTINGS.SEO_UPDATE },
  platform: { view: PERMISSIONS.SETTINGS.PLATFORM_VIEW, update: PERMISSIONS.SETTINGS.PLATFORM_UPDATE },
  announcement: { view: PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW, update: PERMISSIONS.SETTINGS.ANNOUNCEMENT_UPDATE },
  navigation: { view: PERMISSIONS.SETTINGS.NAVIGATION_VIEW, update: PERMISSIONS.SETTINGS.NAVIGATION_UPDATE },
  messaging: { view: PERMISSIONS.SETTINGS.MESSAGING_VIEW, update: PERMISSIONS.SETTINGS.MESSAGING_UPDATE },
  privacy: { view: PERMISSIONS.SETTINGS.PRIVACY_VIEW, update: PERMISSIONS.SETTINGS.PRIVACY_UPDATE },
};

export const SOCIAL_KEYS = ['facebook', 'instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'whatsapp'] as const;
export const SEO_PAGES = ['home', 'products', 'about', 'contact', 'faq'] as const;
export const FONT_IDS = ['cairo', 'tajawal', 'inter'] as const;

/** Locale code -> text. The API serialises an empty map as `{}`. */
export type TranslationMap = Record<string, string>;
export type ColorValues = Partial<Record<SettingsColorKey, string>>;

/** `GET /v1/admin/settings/{group}` bodies (SettingService::group). Images: stored path + `_url`. */
export interface IdentityResponse {
  brand_name: TranslationMap;
  short_description: TranslationMap;
  tagline: TranslationMap;
  logo_light: string | null;
  logo_light_url: string | null;
  logo_dark: string | null;
  logo_dark_url: string | null;
  favicon: string | null;
  favicon_url: string | null;
  /** Compact mark (navbar, loader, sidebar, apple-touch-icon). */
  logo_icon?: string | null;
  logo_icon_url?: string | null;
  footer_credit?: TranslationMap | unknown[];
  colors: { light?: ColorValues; dark?: ColorValues };
  font: string;
  roundness: string | null;
}

export interface ContactResponse {
  phones: string[];
  email: string | null;
  address: TranslationMap;
  map_url: string | null;
  working_hours: TranslationMap;
  social: Partial<Record<string, string | null>>;
  page_title?: TranslationMap | unknown[];
  page_subtitle?: TranslationMap | unknown[];
  whatsapp_card_title?: TranslationMap | unknown[];
  whatsapp_card_subtitle?: TranslationMap | unknown[];
}

export interface SeoPageResponse {
  title?: TranslationMap;
  description?: TranslationMap;
}

export interface SeoResponse {
  title_template: TranslationMap;
  default_title: TranslationMap;
  default_description: TranslationMap;
  og_image: string | null;
  og_image_url: string | null;
  pages: Partial<Record<string, SeoPageResponse>>;
  google_analytics_id: string | null;
  search_console_verification: string | null;
}

export interface PlatformResponse {
  orders_whatsapp_phone: string | null;
  default_delivery_fee: string;
  min_order_amount: string;
  currency_label: TranslationMap;
  orders_enabled: boolean;
  orders_disabled_message: TranslationMap;
  /** ISO 4217 code (`^[A-Z]{3}$`) or null. */
  currency_code?: string | null;
  /** PHP timezone identifier or null (the backend then falls back to config, then UTC). */
  business_timezone?: string | null;
  delivery_note?: TranslationMap | unknown[];
  estimate_note?: TranslationMap | unknown[];
  stock_label?: TranslationMap | unknown[];
}

/** `GET /v1/admin/settings/messaging`: WhatsApp templates (`{token}` placeholders from a per-key allow-list). */
export type MessagingResponse = Partial<Record<string, TranslationMap | unknown[]>>;

export interface PrivacyResponse {
  consent_enabled: boolean;
  consent_text: TranslationMap | unknown[];
  accept_label: TranslationMap | unknown[];
  decline_label: TranslationMap | unknown[];
  /** Slug of a published CMS page, or null. */
  policy_page: string | null;
}

export interface AnnouncementResponse {
  enabled: boolean;
  items: TranslationMap[];
}

/** PHP serialises an empty translation map as `[]`; anything that is not a map becomes `{}`. */
export const asTranslationMap = (value: unknown): TranslationMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    : {};

/** An image control: the stored URL, a freshly picked file, or a pending removal. */
export interface ImageState {
  url: string | null;
  file: File | null;
  remove: boolean;
}
