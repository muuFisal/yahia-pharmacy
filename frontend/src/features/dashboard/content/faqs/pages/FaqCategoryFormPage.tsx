import React from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { useActiveLocales, type LocaleInfo } from '@/hooks/useActiveLocales';
import { useFormPage } from '@/hooks/useFormPage';
import { faqCategoriesApi } from '../api/faqs.api';
import { LocaleTabs } from '@/features/dashboard/components/LocaleTabs';
import { useLocaleTabs } from '@/features/dashboard/components/useLocaleTabs';
import { EMPTY_FAQ_CATEGORY, toCategoryPayload, toCategoryValues, type FaqCategoryFormValues } from '../lib/faqForm';

const LIST_PATH = '/admin/dashboard/content/faq-categories';
const SHOWN_FIELDS = ['name', 'is_active'];

export const FaqCategoryFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const categoryId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const form = useFormPage<FaqCategoryFormValues>({
    initial: EMPTY_FAQ_CATEGORY,
    load: categoryId === null ? undefined : () => faqCategoriesApi.get(categoryId).then(toCategoryValues),
  });
  const { values, setValue, submitError } = form;
  const errorOf = (l: LocaleInfo) => submitError?.getFieldError(`name.${l.code}`) ?? (l.isDefault ? submitError?.getFieldError('name') : undefined);
  const { locale, setActive } = useLocaleTabs(locales, submitError, (l) => errorOf(l) !== undefined);

  const onSubmit = () => {
    const body = toCategoryPayload(values, locales.map((l) => l.code));
    const run = () => (categoryId === null ? faqCategoriesApi.create(body) : faqCategoriesApi.update(categoryId, body));
    void form.submit(run, t(categoryId === null ? 'dashboard:content.faqCategories.toast.created' : 'dashboard:content.faqCategories.toast.updated'), LIST_PATH);
  };

  const loadMessage = form.loadError ? (form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')) : null;

  return (
    <FormPageShell
      title={t(categoryId === null ? 'dashboard:content.faqCategories.form.createTitle' : 'dashboard:content.faqCategories.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:content.faqCategories.form.section')} description={t('dashboard:content.faqCategories.form.description')}>
        <div className="flex flex-col gap-4">
          <LocaleTabs locales={locales} active={locale.code} onChange={setActive} hasError={(l) => errorOf(l) !== undefined} label={t('dashboard:content.faqs.localeTabs')}>
          <Input
            key={`name-${locale.code}`}
            label={`${t('dashboard:content.faqCategories.form.name')} (${locale.nativeName})`}
            dir={locale.direction}
            value={values.name[locale.code] ?? ''}
            onChange={(e) => setValue('name', { ...values.name, [locale.code]: e.target.value })}
            error={errorOf(locale)}
            required={locale.isDefault}
          />
          </LocaleTabs>
          <Switch
            label={t('dashboard:content.faqCategories.form.active')}
            description={t('dashboard:content.faqCategories.form.activeDescription')}
            checked={values.is_active}
            onChange={(v) => setValue('is_active', v)}
          />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default FaqCategoryFormPage;
