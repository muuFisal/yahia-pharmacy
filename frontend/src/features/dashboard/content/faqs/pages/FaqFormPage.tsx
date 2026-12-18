import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Select } from '@/components/ui/Select/Select';
import { Switch } from '@/components/ui/Switch/Switch';
import { PERMISSIONS } from '@/config/permissions';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { useFormPage } from '@/hooks/useFormPage';
import { usePermissions } from '@/hooks/usePermissions';
import { faqCategoriesApi, faqsApi } from '../api/faqs.api';
import type { FaqCategory } from '../api/faqs.types';
import { FaqLocaleFields } from '../components/FaqLocaleFields';
import { EMPTY_FAQ, toFaqPayload, toFaqValues, type FaqFormValues } from '../lib/faqForm';

const LIST_PATH = '/admin/dashboard/content/faqs';
const SHOWN_FIELDS = ['question', 'answer', 'faq_category_id', 'is_active'];

export const FaqFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const faqId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const { hasPermission } = usePermissions();
  const canPickCategory = hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_LIST);
  const [categories, setCategories] = useState<FaqCategory[]>([]);
  useEffect(() => {
    if (!canPickCategory) return;
    let alive = true;
    faqCategoriesApi.list({ status: 'active', page: 1, per_page: 100 }).then((r) => alive && setCategories(r.items)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [canPickCategory]);

  const form = useFormPage<FaqFormValues>({
    initial: EMPTY_FAQ,
    load: faqId === null ? undefined : () => faqsApi.get(faqId).then(toFaqValues),
  });
  const { values, setValue, submitError } = form;
  const fieldError = (name: string) => submitError?.getFieldError(name);
  const onText = (key: 'question' | 'answer', locale: string, value: string) => setValue(key, { ...values[key], [locale]: value });

  const onSubmit = () => {
    const body = toFaqPayload(values, locales.map((l) => l.code));
    const run = () => (faqId === null ? faqsApi.create(body) : faqsApi.update(faqId, body));
    void form.submit(run, t(faqId === null ? 'dashboard:content.faqs.toast.created' : 'dashboard:content.faqs.toast.updated'), LIST_PATH);
  };

  const loadMessage = form.loadError ? (form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')) : null;
  const options = [
    { value: '', label: t('dashboard:content.faqs.uncategorized') },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <FormPageShell
      title={t(faqId === null ? 'dashboard:content.faqs.form.createTitle' : 'dashboard:content.faqs.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:content.faqs.form.contentSection')} description={t('dashboard:content.faqs.form.contentDescription')}>
        <FaqLocaleFields values={values} onChange={onText} locales={locales} fieldError={fieldError} submitError={submitError} />
      </FormSection>
      <FormSection title={t('dashboard:content.faqs.form.settingsSection')} description={t('dashboard:content.faqs.form.settingsDescription')}>
        <div className="flex flex-col gap-4">
          {canPickCategory && (
            <Select
              name="faq_category_id"
              label={t('dashboard:content.faqs.form.category')}
              value={values.faq_category_id}
              onChange={(e) => setValue('faq_category_id', e.target.value)}
              options={options}
              error={fieldError('faq_category_id')}
            />
          )}
          <Switch
            label={t('dashboard:content.faqs.form.active')}
            description={t('dashboard:content.faqs.form.activeDescription')}
            checked={values.is_active}
            onChange={(v) => setValue('is_active', v)}
          />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default FaqFormPage;
