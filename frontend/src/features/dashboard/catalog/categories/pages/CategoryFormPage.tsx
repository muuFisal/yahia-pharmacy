import React, { useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { useFormPage } from '@/hooks/useFormPage';
import { categoriesApi } from '../api/categories.api';
import { CategoryLocaleFields } from '../components/CategoryLocaleFields';
import { EMPTY_CATEGORY, toCategoryPayload, toCategoryValues, type CategoryFormValues } from '../lib/categoryForm';
import { slugify, SLUG_MAX_LENGTH } from '../../shared/slugify';

const LIST_PATH = '/admin/dashboard/catalog/categories';
/** Mirrors StoreCategoryRequest `sort_order` max:65535 (unsigned smallint). */
const SORT_ORDER_MAX = 65535;
const SHOWN_FIELDS = ['slug', 'name', 'description', 'image', 'remove_image', 'sort_order', 'is_active'];
const SUGGEST_FROM = 'en';
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const CategoryFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const categoryId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const slugTouched = useRef(false);
  const form = useFormPage<CategoryFormValues>({
    initial: EMPTY_CATEGORY,
    load: categoryId === null ? undefined : () => categoriesApi.get(categoryId).then(toCategoryValues),
  });
  const { values, setValue, submitError } = form;
  const fieldError = (name: string) => submitError?.getFieldError(name);

  const onText = (key: 'name' | 'description', locale: string, value: string) => {
    setValue(key, { ...values[key], [locale]: value });
    // Suggest the slug from the English name until the admin edits it (create only; an existing slug is never rewritten).
    if (key === 'name' && locale === SUGGEST_FROM && categoryId === null && !slugTouched.current) {
      setValue('slug', slugify(value));
    }
  };

  const onSubmit = () => {
    const body = toCategoryPayload(values, locales.map((l) => l.code));
    const run = () => (categoryId === null ? categoriesApi.create(body) : categoriesApi.update(categoryId, body));
    void form.submit(run, t(categoryId === null ? 'dashboard:catalog.categories.toast.created' : 'dashboard:catalog.categories.toast.updated'), LIST_PATH);
  };

  const loadMessage = form.loadError ? (form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')) : null;

  return (
    <FormPageShell
      title={t(categoryId === null ? 'dashboard:catalog.categories.form.createTitle' : 'dashboard:catalog.categories.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:catalog.categories.form.section')} description={t('dashboard:catalog.categories.form.description')}>
        <CategoryLocaleFields values={values} onChange={onText} locales={locales} fieldError={fieldError} submitError={submitError} />
      </FormSection>
      <FormSection title={t('dashboard:catalog.categories.form.settingsSection')} description={t('dashboard:catalog.categories.form.settingsDescription')}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Input
              label={t('dashboard:catalog.categories.form.slug')}
              dir="ltr"
              maxLength={SLUG_MAX_LENGTH}
              value={values.slug}
              onChange={(e) => {
                slugTouched.current = true;
                setValue('slug', e.target.value);
              }}
              // Same normalisation as the suggestion (and the product form): no 422 round trip for "My Slug".
              onBlur={() => setValue('slug', slugify(values.slug))}
              error={fieldError('slug')}
              required
            />
            <p className="text-xs text-on-surface-variant">{t('dashboard:catalog.categories.form.slugHint')}</p>
          </div>
          <ImageField
            label={t('dashboard:catalog.categories.form.image')}
            value={values.image}
            onChange={(v) => setValue('image', v)}
            accept={IMAGE_TYPES}
            error={fieldError('image')}
          />
          <Input
            label={t('dashboard:catalog.categories.form.sortOrder')}
            type="number"
            min={0}
            max={SORT_ORDER_MAX}
            step={1}
            dir="ltr"
            value={values.sort_order}
            onChange={(e) => setValue('sort_order', e.target.value)}
            error={fieldError('sort_order')}
          />
          <Switch
            label={t('dashboard:catalog.categories.form.active')}
            description={t('dashboard:catalog.categories.form.activeDescription')}
            checked={values.is_active}
            onChange={(v) => setValue('is_active', v)}
          />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default CategoryFormPage;
