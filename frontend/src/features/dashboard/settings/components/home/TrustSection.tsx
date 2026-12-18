import React from 'react';
import { useTranslation } from 'react-i18next';
import { TRUST_SCHEMA } from '../../api/home.schema';
import { SchemaFields } from './SchemaFields';
import { SectionCard } from './SectionCard';
import { type HomeSectionProps } from './sectionProps';

export const TrustSection: React.FC<HomeSectionProps> = ({
  value, onChange, locales, fieldError, disabled, defaultOpen, hasError,
}) => {
  const { t } = useTranslation('dashboard');
  return (
    <SectionCard title={t('settings.home.sections.trust_features.title')} description={t('settings.home.sections.trust_features.description')}
      visible={value.visible} onVisibleChange={(visible) => onChange({ ...value, visible })}
      defaultOpen={defaultOpen} hasError={hasError} disabled={disabled}>
      <SchemaFields schema={TRUST_SCHEMA} value={value} onChange={(next) => onChange({ ...value, ...next, visible: value.visible })}
        path="trust_features" labelKey={(field) => `settings.home.fields.trust_features.${field}`} locales={locales} fieldError={fieldError} />
    </SectionCard>
  );
};
