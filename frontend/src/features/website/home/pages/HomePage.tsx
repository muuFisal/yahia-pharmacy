import React from 'react';
import type { HomeSectionKey } from '@/app/context';
import { useBranding } from '@/hooks/useBranding';
import { useSeo } from '@/lib/seo/useSeo';
import { HOME_SECTION_KEYS } from '../../settings/storefrontSettings.mapper';
import {
  HeroSection,
  CategoriesSection,
  OffersSection,
  ProductsSection,
  PrescriptionBanner,
  AboutUsSection,
  TrustFeatures
} from '../../components';

/** Each home section key and the component that renders it (each one hides itself when it has nothing to show). */
const SECTIONS: Record<HomeSectionKey, React.FC> = {
  hero: HeroSection,
  categories_section: CategoriesSection,
  offers_section: OffersSection,
  prescription_banner: PrescriptionBanner,
  products_section: ProductsSection,
  about: AboutUsSection,
  trust_features: TrustFeatures,
};

/** The home page renders its sections in the order set in `home.sections_order` (structural default otherwise). */
export const HomePage: React.FC = () => {
  useSeo({ path: '/' });
  const { settings } = useBranding();
  const order = settings?.home?.sectionsOrder ?? HOME_SECTION_KEYS;
  return (
    <div className="flex flex-col min-h-screen">
      {order.map((key) => {
        const Section = SECTIONS[key];
        return <Section key={key} />;
      })}
    </div>
  );
};

export default HomePage;
