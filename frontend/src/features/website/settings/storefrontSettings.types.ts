/**
 * Public payload of `GET /v1/storefront/settings` (backend StorefrontSettingsResource).
 * Locale-resolved: translatable fields arrive as `*_display`, images as `*_url`,
 * and the raw translation maps are never part of it. Every group and field is optional
 * so a partial or older backend degrades to the frontend defaults.
 */
type Nullable<T> = T | null;
type CatalogSection = {
  visible?: boolean;
  pill?: Nullable<string>;
  title?: Nullable<string>;
  subtitle?: Nullable<string>;
};
type ColorSet = Partial<Record<string, string | null>>;

export interface StorefrontSettingsResponse {
  identity?: {
    brand_name_display?: string;
    short_description_display?: string;
    tagline_display?: string;
    logo_light_url?: Nullable<string>;
    logo_dark_url?: Nullable<string>;
    favicon_url?: Nullable<string>;
    colors?: { light?: ColorSet; dark?: ColorSet };
    font?: Nullable<string>;
    roundness?: Nullable<string>;
  };
  contact?: {
    phones?: string[];
    email?: Nullable<string>;
    address_display?: string;
    map_url?: Nullable<string>;
    working_hours_display?: string;
    social?: Partial<Record<string, string | null>> | unknown[];
  };
  seo?: {
    title_template_display?: string;
    default_title_display?: string;
    default_description_display?: string;
    og_image_url?: Nullable<string>;
    pages_display?: Partial<Record<string, { title?: string; description?: string }>> | unknown[];
    google_analytics_id?: Nullable<string>;
    search_console_verification?: Nullable<string>;
  };
  platform?: {
    orders_whatsapp_phone?: Nullable<string>;
    default_delivery_fee?: Nullable<string | number>;
    min_order_amount?: Nullable<string | number>;
    currency_label_display?: string;
    orders_enabled?: boolean;
    orders_disabled_message_display?: string;
  };
  announcement?: {
    enabled?: boolean;
    items_display?: string[];
  };
  home?: {
    hero?: {
      visible?: boolean;
      badge?: Nullable<string>;
      title_line1?: Nullable<string>;
      title_line2?: Nullable<string>;
      subtitle?: Nullable<string>;
      cta_primary_label?: Nullable<string>;
      cta_secondary_label?: Nullable<string>;
      highlights?: Array<{ icon?: Nullable<string>; title?: Nullable<string>; subtitle?: Nullable<string> }>;
      card_title?: Nullable<string>;
      card_description?: Nullable<string>;
      trusted_value?: Nullable<string>;
      trusted_label?: Nullable<string>;
    };
    hero_image_url?: Nullable<string>;
    prescription_banner?: {
      visible?: boolean;
      pill?: Nullable<string>;
      title?: Nullable<string>;
      subtitle?: Nullable<string>;
      checks?: Array<{ text?: Nullable<string> }>;
      cta_label?: Nullable<string>;
    };
    trust_features?: {
      visible?: boolean;
      items?: Array<{ icon?: Nullable<string>; title?: Nullable<string>; description?: Nullable<string> }>;
    };
    about?: {
      visible?: boolean;
      pill?: Nullable<string>;
      title?: Nullable<string>;
      subtitle?: Nullable<string>;
      description?: Nullable<string>;
      years_value?: Nullable<string>;
      years_title?: Nullable<string>;
      years_subtitle?: Nullable<string>;
      badge?: Nullable<string>;
      cta_label?: Nullable<string>;
      stats?: Array<{ value?: Nullable<string>; label?: Nullable<string> }>;
      features?: Array<{ icon?: Nullable<string>; title?: Nullable<string>; description?: Nullable<string> }>;
    };
    about_image_url?: Nullable<string>;
    categories_section?: CatalogSection;
    offers_section?: CatalogSection & { badge?: Nullable<string> };
    products_section?: CatalogSection & { cta_label?: Nullable<string> };
  };
}
