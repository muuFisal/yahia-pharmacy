import { PERMISSIONS, type PermissionKey } from '@/config/permissions';
import type { SettingsColorKey } from '@/lib/settingsColors';

export const SETTING_GROUPS = ['identity', 'contact', 'home', 'seo', 'platform', 'announcement'] as const;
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
}

export interface AnnouncementResponse {
  enabled: boolean;
  items: TranslationMap[];
}

/** An image control: the stored URL, a freshly picked file, or a pending removal. */
export interface ImageState {
  url: string | null;
  file: File | null;
  remove: boolean;
}
