import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import { SEO_PAGES } from '../api/settings.types';
import type { SeoPageValues } from './seoPages';
import { TranslatableField } from './TranslatableField';

interface SeoPagesSectionProps {
  value: SeoPageValues;
  onChange: (value: SeoPageValues) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
}

/** Per-page title + description overrides (home, products, about, contact). */
export const SeoPagesSection: React.FC<SeoPagesSectionProps> = ({ value, onChange, locales, fieldError }) => {
  const { t } = useTranslation('dashboard');
  return (
    <FormSection title={t('settings.seo.pages')} description={t('settings.seo.pagesDescription')}>
      {SEO_PAGES.map((page) => (
        <div key={page} className="flex flex-col gap-3 rounded-2xl border border-outline-variant/20 p-4">
          <h3 className="text-sm font-bold text-on-surface">{t(`settings.seo.pageNames.${page}`)}</h3>
          <TranslatableField label={t('settings.seo.pageTitle')} name={`pages.${page}.title`} value={value[page].title}
            onChange={(title) => onChange({ ...value, [page]: { ...value[page], title } })} locales={locales} fieldError={fieldError} />
          <TranslatableField label={t('settings.seo.pageDescription')} name={`pages.${page}.description`} textarea
            value={value[page].description}
            onChange={(description) => onChange({ ...value, [page]: { ...value[page], description } })}
            locales={locales} fieldError={fieldError} />
        </div>
      ))}
    </FormSection>
  );
};
