import React from 'react';
import { useTranslation } from 'react-i18next';
import { PRESCRIPTION_SCHEMA } from '../../api/home.schema';
import { SchemaFields } from './SchemaFields';
import { SectionCard } from './SectionCard';
import { type HomeSectionProps } from './sectionProps';

export const PrescriptionSection: React.FC<HomeSectionProps> = ({
  value, onChange, locales, fieldError, disabled, defaultOpen, hasError,
}) => {
  const { t } = useTranslation('dashboard');
  return (
    <SectionCard title={t('settings.home.sections.prescription_banner.title')} description={t('settings.home.sections.prescription_banner.description')}
      visible={value.visible} onVisibleChange={(visible) => onChange({ ...value, visible })}
      defaultOpen={defaultOpen} hasError={hasError} disabled={disabled}>
      <SchemaFields schema={PRESCRIPTION_SCHEMA} value={value} onChange={(next) => onChange({ ...value, ...next, visible: value.visible })}
        path="prescription_banner" labelKey={(field) => `settings.home.fields.prescription_banner.${field}`} locales={locales} fieldError={fieldError} />
    </SectionCard>
  );
};
