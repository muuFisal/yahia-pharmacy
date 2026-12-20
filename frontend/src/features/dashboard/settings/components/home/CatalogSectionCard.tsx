import React from 'react';
import { useTranslation } from 'react-i18next';
import type { SectionSchema } from '../../api/home.schema';
import { SchemaFields } from './SchemaFields';
import { SectionCard } from './SectionCard';
import { type HomeSectionProps } from './sectionProps';

/** The three catalog sections of the home group (also their i18n and 422 key prefix). */
export type CatalogSectionKey = 'categories_section' | 'offers_section' | 'products_section';

interface CatalogSectionCardProps extends HomeSectionProps {
  /** Settings key of the section (`categories_section`, `offers_section`, `products_section`). */
  sectionKey: CatalogSectionKey;
  /** Shared pill/title/subtitle fields plus the section's own extra field (badge or button label). */
  schema: SectionSchema;
}

/** One storefront catalog section (categories, offers, products): visible switch plus its translatable copy. */
export const CatalogSectionCard: React.FC<CatalogSectionCardProps> = ({
  sectionKey, schema, value, onChange, locales, fieldError, disabled, defaultOpen, hasError,
}) => {
  const { t } = useTranslation('dashboard');
  return (
    <SectionCard title={t(`settings.home.sections.${sectionKey}.title`)} description={t(`settings.home.sections.${sectionKey}.description`)}
      visible={value.visible} onVisibleChange={(visible) => onChange({ ...value, visible })}
      defaultOpen={defaultOpen} hasError={hasError} disabled={disabled}>
      <SchemaFields schema={schema} value={value} onChange={(next) => onChange({ ...value, ...next, visible: value.visible })}
        path={sectionKey} labelKey={(field) => `settings.home.fields.${sectionKey}.${field}`} locales={locales} fieldError={fieldError} />
    </SectionCard>
  );
};
