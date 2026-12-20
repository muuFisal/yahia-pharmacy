import { createContext } from 'react';
import type { FontOption } from '../theme/tokens';

/** Home-page marketing copy served by the `home` settings group (already locale-resolved). */
export interface HomeHeroContent {
  visible: boolean;
  badge?: string;
  titleLine1?: string;
  titleLine2?: string;
  subtitle?: string;
  ctaPrimaryLabel?: string;
  ctaSecondaryLabel?: string;
  highlights: Array<{ icon: string; title?: string; subtitle?: string }>;
  cardTitle?: string;
  cardDescription?: string;
  trustedValue?: string;
  trustedLabel?: string;
}

export interface HomePrescriptionBannerContent {
  visible: boolean;
  pill?: string;
  title?: string;
  subtitle?: string;
  checks: string[];
  ctaLabel?: string;
}

export interface HomeTrustFeaturesContent {
  visible: boolean;
  items: Array<{ icon: string; title?: string; description?: string }>;
}

export interface HomeAboutContent {
  visible: boolean;
  pill?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  yearsValue?: string;
  yearsTitle?: string;
  yearsSubtitle?: string;
  badge?: string;
  ctaLabel?: string;
  stats: Array<{ value?: string; label?: string }>;
  features: Array<{ icon: string; title?: string; description?: string }>;
}

/** Copy of a catalog home section (categories / offers / products); `badge` and `ctaLabel` are per-section extras. */
export interface HomeCatalogSectionContent {
  visible: boolean;
  pill?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  ctaLabel?: string;
}

export interface HomeSettings {
  hero?: HomeHeroContent;
  categoriesSection?: HomeCatalogSectionContent;
  offersSection?: HomeCatalogSectionContent;
  productsSection?: HomeCatalogSectionContent;
  heroImageUrl?: string;
  prescriptionBanner?: HomePrescriptionBannerContent;
  trustFeatures?: HomeTrustFeaturesContent;
  about?: HomeAboutContent;
  aboutImageUrl?: string;
}

export interface StorefrontSettings {
  brandName?: string;
  /** undefined = backend did not send the group (offline/older API): sections use neutral fallbacks. */
  home?: HomeSettings;
  themeMode?: string;
  colors?: {
    light?: {
      primary?: string;
      primaryContainer?: string;
      secondary?: string;
      secondaryContainer?: string;
      background?: string;
      surface?: string;
      onBackground?: string;
      onSurface?: string;
      error?: string;
    };
    dark?: {
      primary?: string;
      primaryContainer?: string;
      secondary?: string;
      secondaryContainer?: string;
      background?: string;
      surface?: string;
      onBackground?: string;
      onSurface?: string;
      error?: string;
    };
  };
  fonts?: Array<{ id: string; label: string; family: string }>;
  fontFamily?: string;
  roundness?: string;
  logo?: string;
  favicon?: string;
  contactEmail?: string;
  contactPhone?: string;
  socialLinks?: {
    facebook?: string | null;
    youtube?: string | null;
    instagram?: string | null;
    tiktok?: string | null;
    xUrl?: string | null;
    linkedin?: string | null;
    whatsapp?: string | null;
  };
  metaKeywords?: string;
  metaDescription?: string;
  shortDescription?: string;
  /** Doctor / owner line shown under the brand name; empty hides it. */
  tagline?: string;
  logoDark?: string;
  contactPhones?: string[];
  address?: string;
  mapUrl?: string;
  workingHours?: string;
  /** undefined = backend did not say (offline/older API): the bar falls back to its defaults. */
  announcementEnabled?: boolean;
  announcementItems?: string[];
  ordersWhatsappPhone?: string | null;
  ordersEnabled?: boolean;
  ordersDisabledMessage?: string;
  currencyLabel?: string;
  defaultDeliveryFee?: number;
  minOrderAmount?: number;
  seo?: {
    titleTemplate?: string;
    defaultTitle?: string;
    defaultDescription?: string;
    ogImage?: string;
    pages: Record<string, { title?: string; description?: string }>;
    googleAnalyticsId?: string;
    searchConsoleVerification?: string;
  };
}

// --- Theme Context ---
export interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}
export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// --- Language Context ---
export interface LanguageContextType {
  language: 'ar' | 'en';
  setLanguage: (lang: 'ar' | 'en') => Promise<boolean> | void;
  dir: 'rtl' | 'ltr';
}
export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// --- Font Context ---
export interface FontContextType {
  activeFont: string;
  setFont: (fontId: string) => void;
  fontOptions: FontOption[];
}
export const FontContext = createContext<FontContextType | undefined>(undefined);

// --- Branding Context ---
export interface BrandingContextType {
  brandName: string;
  settings: StorefrontSettings | null;
  /** Drops the cached settings and refetches them (used after the admin saves settings). */
  refreshSettings: () => Promise<void>;
}
export const BrandingContext = createContext<BrandingContextType | undefined>(undefined);
