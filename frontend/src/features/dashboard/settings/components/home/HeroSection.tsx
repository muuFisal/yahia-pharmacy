import React from 'react';
import { useTranslation } from 'react-i18next';
import { HERO_SCHEMA } from '../../api/home.schema';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { SchemaFields } from './SchemaFields';
import { SectionCard } from './SectionCard';
import { HOME_IMAGE_TYPES, type HomeImageSectionProps } from './sectionProps';

export const HeroSection: React.FC<HomeImageSectionProps> = ({
  value, onChange, locales, fieldError, disabled, defaultOpen, hasError, image, onImageChange,
}) => {
  const { t } = useTranslation('dashboard');
  return (
    <SectionCard title={t('settings.home.sections.hero.title')} description={t('settings.home.sections.hero.description')}
      visible={value.visible} onVisibleChange={(visible) => onChange({ ...value, visible })}
      defaultOpen={defaultOpen} hasError={hasError} disabled={disabled}>
      <ImageField label={t('settings.home.fields.hero.hero_image')} value={image} accept={HOME_IMAGE_TYPES}
        onChange={onImageChange} error={fieldError('hero_image')} />
      <SchemaFields schema={HERO_SCHEMA} value={value} onChange={(next) => onChange({ ...value, ...next, visible: value.visible })}
        path="hero" labelKey={(field) => `settings.home.fields.hero.${field}`} locales={locales} fieldError={fieldError} />
    </SectionCard>
  );
};
