import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { ImageField } from '@/features/dashboard/settings/components/ImageField';
import type { ImageState } from '@/features/dashboard/settings/api/settings.types';
import type { PageFormValues } from '../lib/pageForm';

const OG_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

interface Props {
  values: PageFormValues;
  setValue: <K extends keyof PageFormValues>(key: K, value: PageFormValues[K]) => void;
  onSlugEdited: () => void;
  fieldError: (name: string) => string | undefined;
}

export const PageSettingsFields: React.FC<Props> = ({ values, setValue, onSlugEdited, fieldError }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Input
            label={t('content.pages.form.slug')}
            dir="ltr"
            value={values.slug}
            disabled={values.is_system}
            onChange={(e) => {
              onSlugEdited();
              setValue('slug', e.target.value);
            }}
            error={fieldError('slug')}
          />
          {values.is_system ? (
            <p className="flex items-center gap-1 text-xs text-on-surface-variant">
              <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
              {t('content.pages.form.slugLocked')}
            </p>
          ) : (
            <p className="text-xs text-on-surface-variant">{t('content.pages.form.slugHint')}</p>
          )}
        </div>
        <Input
          label={t('content.pages.form.sortOrder')}
          type="number"
          dir="ltr"
          min={0}
          value={values.sort_order}
          onChange={(e) => setValue('sort_order', e.target.value)}
          error={fieldError('sort_order')}
        />
      </div>
      <Switch
        label={t('content.pages.form.published')}
        description={t('content.pages.form.publishedDescription')}
        checked={values.is_published}
        onChange={(v) => setValue('is_published', v)}
      />
      <ImageField
        label={t('content.pages.form.ogImage')}
        value={values.og_image}
        accept={OG_TYPES}
        onChange={(v: ImageState) => setValue('og_image', v)}
        error={fieldError('og_image')}
      />
    </div>
  );
};

export default PageSettingsFields;
