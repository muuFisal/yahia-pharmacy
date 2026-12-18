import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { PERMISSIONS } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { useFormPage } from '@/hooks/useFormPage';
import { settingsApi } from '@/features/dashboard/settings/api/settings.api';
import type { SeoResponse } from '@/features/dashboard/settings/api/settings.types';
import { pagesApi } from '../api/pages.api';
import { PageLocaleFields } from '../components/PageLocaleFields';
import { PageSettingsFields } from '../components/PageSettingsFields';
import { EMPTY_PAGE, slugify, toPagePayload, toPageValues, type PageFormValues } from '../lib/pageForm';

const LIST_PATH = '/admin/dashboard/content/pages';
const SHOWN_FIELDS = ['slug', 'title', 'content', 'meta_title', 'meta_description', 'is_published', 'sort_order', 'og_image'];
const SUGGEST_FROM = 'en';

export const PageFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const pageId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const { hasPermission } = usePermissions();
  const canReadSeo = hasPermission(PERMISSIONS.SETTINGS.SEO_VIEW);
  const [titleTemplates, setTitleTemplates] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!canReadSeo) return;
    let alive = true;
    // Preview only: without the SEO group the preview falls back to the resolved public template.
    settingsApi.get<SeoResponse>('seo').then((seo) => alive && setTitleTemplates(seo.title_template)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [canReadSeo]);
  const slugTouched = useRef(false);
  const form = useFormPage<PageFormValues>({
    initial: EMPTY_PAGE,
    load: pageId === null ? undefined : () => pagesApi.get(pageId).then(toPageValues),
  });
  const { values, setValue, submitError } = form;
  const fieldError = (name: string) => submitError?.getFieldError(name);

  const onText = (key: 'title' | 'content' | 'meta_title' | 'meta_description', locale: string, value: string) => {
    setValue(key, { ...values[key], [locale]: value });
    // Suggest the slug from the English title while it is untouched (create only; system slugs are fixed).
    if (key === 'title' && locale === SUGGEST_FROM && pageId === null && !slugTouched.current) {
      setValue('slug', slugify(value));
    }
  };

  const onSubmit = () => {
    const codes = locales.map((l) => l.code);
    const body = toPagePayload(values, codes);
    const run = () => (pageId === null ? pagesApi.create(body) : pagesApi.update(pageId, body));
    void form.submit(run, t(pageId === null ? 'dashboard:content.pages.toast.created' : 'dashboard:content.pages.toast.updated'), LIST_PATH);
  };

  const loadMessage = form.loadError
    ? form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')
    : null;
  const previewPath = values.path || `/pages/${values.slug || '…'}`;

  return (
    <FormPageShell
      title={t(pageId === null ? 'dashboard:content.pages.form.createTitle' : 'dashboard:content.pages.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:content.pages.form.contentSection')} description={t('dashboard:content.pages.form.contentDescription')}>
        <PageLocaleFields values={values} onChange={onText} locales={locales} fieldError={fieldError} previewPath={previewPath}
          submitError={submitError} titleTemplates={titleTemplates} />
      </FormSection>
      <FormSection title={t('dashboard:content.pages.form.settingsSection')} description={t('dashboard:content.pages.form.settingsDescription')}>
        <PageSettingsFields
          values={values}
          setValue={setValue}
          onSlugEdited={() => {
            slugTouched.current = true;
          }}
          fieldError={fieldError}
        />
      </FormSection>
    </FormPageShell>
  );
};

export default PageFormPage;
