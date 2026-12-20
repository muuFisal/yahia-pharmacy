import React from 'react';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { CATEGORIES_SECTION_SCHEMA, OFFERS_SECTION_SCHEMA, PRODUCTS_SECTION_SCHEMA } from '../api/home.schema';
import { HOME_FIELDS, emptyHome, homeFromServer, homePayloads } from '../api/home.payload';
import type { HomeResponse, HomeValues } from '../api/home.schema';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { CatalogSectionCard } from './home/CatalogSectionCard';
import { AboutSection } from './home/AboutSection';
import { HeroSection } from './home/HeroSection';
import { PrescriptionSection } from './home/PrescriptionSection';
import { SectionOrderCard } from './home/SectionOrderCard';
import { TrustSection } from './home/TrustSection';
import { SettingsFormShell } from './SettingsFormShell';
import type { SettingsTabProps } from './settingsTab.types';

const EMPTY = emptyHome();

/** Storefront home page content: section order, hero, prescription banner, trust features, about block and the catalog section copy. */
export const HomeTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved }) => {
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<HomeResponse, HomeValues>({
    group: 'home',
    initial: EMPTY,
    fromServer: homeFromServer,
    fields: HOME_FIELDS,
    onSaved,
    toPayload: (values) => homePayloads(values, codes),
  });
  const { values, setValue } = form;
  const errorKeys = Object.keys(form.submitError?.fields ?? {});
  const common = (key: string) => ({
    locales, fieldError, disabled: !canUpdate, defaultOpen: !canUpdate || key === 'hero',
    hasError: errorKeys.some((name) => name === key || name.startsWith(`${key}.`) || name.startsWith(`${key}_`)),
  });

  // the key-level message first, then each item's, deduplicated: every `sections_order*` key counts as shown
  const orderErrors = [...new Set(errorKeys
    .filter((name) => name === 'sections_order' || name.startsWith('sections_order.'))
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .map((name) => fieldError(name))
    .filter((message): message is string => message !== undefined))];

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <SectionOrderCard order={values.sections_order} onChange={(v) => setValue('sections_order', v)} disabled={!canUpdate}
        errors={orderErrors} />
      <HeroSection {...common('hero')} value={values.hero} onChange={(v) => setValue('hero', v)}
        image={values.hero_image} onImageChange={(v) => setValue('hero_image', v)} />
      <PrescriptionSection {...common('prescription_banner')} value={values.prescription_banner}
        onChange={(v) => setValue('prescription_banner', v)} />
      <TrustSection {...common('trust_features')} value={values.trust_features} onChange={(v) => setValue('trust_features', v)} />
      <AboutSection {...common('about')} value={values.about} onChange={(v) => setValue('about', v)}
        image={values.about_image} onImageChange={(v) => setValue('about_image', v)} />
      <CatalogSectionCard {...common('categories_section')} sectionKey="categories_section" schema={CATEGORIES_SECTION_SCHEMA}
        value={values.categories_section} onChange={(v) => setValue('categories_section', v)} />
      <CatalogSectionCard {...common('offers_section')} sectionKey="offers_section" schema={OFFERS_SECTION_SCHEMA}
        value={values.offers_section} onChange={(v) => setValue('offers_section', v)} />
      <CatalogSectionCard {...common('products_section')} sectionKey="products_section" schema={PRODUCTS_SECTION_SCHEMA}
        value={values.products_section} onChange={(v) => setValue('products_section', v)} />
    </SettingsFormShell>
  );
};

export default HomeTab;
