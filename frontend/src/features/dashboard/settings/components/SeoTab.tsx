import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormSection } from '@/components/shared/FormPageShell';
import { Input } from '@/components/ui/Input/Input';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { imageFields, toFormData, toImageState, translationPayload } from '../api/settings.payload';
import { SEO_PAGES, type ImageState, type SeoResponse, type TranslationMap } from '../api/settings.types';
import { useSettingsForm } from '../hooks/useSettingsForm';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { SeoPagesSection } from './SeoPagesSection';
import { emptyPages, pagesFromServer, type SeoPageValues } from './seoPages';
import { SettingsFormShell } from './SettingsFormShell';
import { TranslatableField } from './TranslatableField';
import type { SettingsTabProps } from './settingsTab.types';

interface Values {
  title_template: TranslationMap;
  default_title: TranslationMap;
  default_description: TranslationMap;
  og_image: ImageState;
  pages: SeoPageValues;
  google_analytics_id: string;
  search_console_verification: string;
}

const EMPTY: Values = {
  title_template: {},
  default_title: {},
  default_description: {},
  og_image: toImageState(null),
  pages: emptyPages(),
  google_analytics_id: '',
  search_console_verification: '',
};
const FIELDS = ['title_template', 'default_title', 'default_description', 'og_image', 'pages', 'google_analytics_id', 'search_console_verification'];
const OG_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const fromServer = (r: SeoResponse): Values => ({
  title_template: r.title_template,
  default_title: r.default_title,
  default_description: r.default_description,
  og_image: toImageState(r.og_image_url),
  pages: pagesFromServer(r.pages),
  google_analytics_id: r.google_analytics_id ?? '',
  search_console_verification: r.search_console_verification ?? '',
});

export const SeoTab: React.FC<SettingsTabProps> = ({ canUpdate, onSaved, onDirtyChange }) => {
  const { t } = useTranslation('dashboard');
  const { locales } = useActiveLocales();
  const codes = locales.map((locale) => locale.code);
  const { form, save, error, fieldError } = useSettingsForm<SeoResponse, Values>({
    group: 'seo',
    initial: EMPTY,
    fromServer,
    fields: FIELDS,
    onSaved,
    onDirtyChange,
    toPayload: (v) =>
      toFormData({
        title_template: translationPayload(v.title_template, codes),
        default_title: translationPayload(v.default_title, codes),
        default_description: translationPayload(v.default_description, codes),
        pages: Object.fromEntries(
          SEO_PAGES.map((page) => [page, {
            title: translationPayload(v.pages[page].title, codes),
            description: translationPayload(v.pages[page].description, codes),
          }]),
        ),
        google_analytics_id: v.google_analytics_id.trim(),
        search_console_verification: v.search_console_verification.trim(),
        ...imageFields('og_image', v.og_image),
      }),
  });
  const { values, setValue } = form;

  return (
    <SettingsFormShell onSubmit={save} isSubmitting={form.isSubmitting} isLoading={form.isLoading} canUpdate={canUpdate} error={error}>
      <FormSection title={t('settings.seo.defaults')} description={t('settings.seo.defaultsDescription')}>
        <TranslatableField label={t('settings.seo.titleTemplate')} name="title_template" value={values.title_template}
          onChange={(v) => setValue('title_template', v)} locales={locales} fieldError={fieldError}
          hint={t('settings.seo.titleTemplateHint')} />
        <TranslatableField label={t('settings.seo.defaultTitle')} name="default_title" value={values.default_title}
          onChange={(v) => setValue('default_title', v)} locales={locales} fieldError={fieldError} />
        <TranslatableField label={t('settings.seo.defaultDescription')} name="default_description" textarea
          value={values.default_description} onChange={(v) => setValue('default_description', v)} locales={locales} fieldError={fieldError} />
        <ImageField label={t('settings.seo.ogImage')} value={values.og_image} accept={OG_TYPES}
          onChange={(v) => setValue('og_image', v)} error={fieldError('og_image')} />
      </FormSection>
      <SeoPagesSection value={values.pages} onChange={(v) => setValue('pages', v)} locales={locales} fieldError={fieldError} />
      <FormSection title={t('settings.seo.tracking')}>
        <Input label={t('settings.seo.analyticsId')} dir="ltr" value={values.google_analytics_id}
          onChange={(e) => setValue('google_analytics_id', e.target.value)} error={fieldError('google_analytics_id')} />
        <Input label={t('settings.seo.searchConsole')} dir="ltr" value={values.search_console_verification}
          onChange={(e) => setValue('search_console_verification', e.target.value)} error={fieldError('search_console_verification')} />
      </FormSection>
    </SettingsFormShell>
  );
};

export default SeoTab;
