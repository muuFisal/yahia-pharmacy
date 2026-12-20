import React from 'react';
import { useTranslation } from 'react-i18next';
import { ABOUT_SCHEMA } from '../../api/home.schema';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { SchemaFields } from './SchemaFields';
import { SectionCard } from './SectionCard';
import { HOME_IMAGE_TYPES, type HomeImageSectionProps } from './sectionProps';

export const AboutSection: React.FC<HomeImageSectionProps> = ({
  value, onChange, locales, fieldError, disabled, defaultOpen, hasError, image, onImageChange,
}) => {
  const { t } = useTranslation('dashboard');
  return (
    <SectionCard title={t('settings.home.sections.about.title')} description={t('settings.home.sections.about.description')}
      visible={value.visible} onVisibleChange={(visible) => onChange({ ...value, visible })}
      defaultOpen={defaultOpen} hasError={hasError} disabled={disabled}>
      <ImageField label={t('settings.home.fields.about.about_image')} value={image} accept={HOME_IMAGE_TYPES}
        onChange={onImageChange} error={fieldError('about_image')} />
      <SchemaFields schema={ABOUT_SCHEMA} value={value} onChange={(next) => onChange({ ...value, ...next, visible: value.visible })}
        path="about" labelKey={(field) => `settings.home.fields.about.${field}`} locales={locales} fieldError={fieldError} />
    </SectionCard>
  );
};
