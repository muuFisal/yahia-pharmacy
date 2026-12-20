import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select/Select';
import { useEnumOptions } from '../lib/useProductOptions';
import type { SelectOption } from '../lib/useProductOptions';

interface Props {
  categoryId: string;
  dosageForm: string;
  targetGroup: string;
  categoryOptions: SelectOption[];
  categoriesLoaded: boolean;
  categoriesTruncated: boolean;
  categoriesError?: boolean;
  /** Name of the stored category, used when it is missing from the selectable ones. */
  currentCategoryName: string;
  onChange: (key: 'category_id' | 'dosage_form' | 'target_group', value: string) => void;
  fieldError: (name: string) => string | undefined;
}

const Field: React.FC<{ error?: string; children: React.ReactNode }> = ({ error, children }) => (
  <div className="flex flex-col gap-1.5">
    {children}
    {error && <span className="text-caption font-caption text-error">{error}</span>}
  </div>
);

/** Category, dosage form and target group; the two enums come from `/system/enums`. */
export const ProductClassificationFields: React.FC<Props> = ({ categoryId, dosageForm, targetGroup, categoryOptions, categoriesLoaded, categoriesTruncated, categoriesError, currentCategoryName, onChange, fieldError }) => {
  const { t } = useTranslation('dashboard');
  const dosageForms = useEnumOptions('dosage_forms');
  const targetGroups = useEnumOptions('target_groups');
  const withPlaceholder = (options: SelectOption[]) => [{ value: '', label: t('catalog.products.form.choose') }, ...options];
  // The stored category is no longer selectable (trashed): keep it visible as a disabled option instead of showing the placeholder.
  const staleCategory = categoriesLoaded && categoryId !== '' && !categoryOptions.some((c) => c.value === categoryId);
  const categoryChoices = staleCategory
    ? [...categoryOptions, { value: categoryId, label: currentCategoryName || categoryId, disabled: true }]
    : categoryOptions;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field error={fieldError('category_id')}>
        <Select name="category_id" label={t('catalog.products.form.category')} value={categoryId} options={withPlaceholder(categoryChoices)} onChange={(e) => onChange('category_id', e.target.value)} />
        {staleCategory && <p role="status" className="text-xs text-error">{t('catalog.products.form.categoryUnavailable')}</p>}
        {categoriesError && <p role="alert" className="text-xs text-error">{t('catalog.products.filters.categoriesError')}</p>}
        {categoriesTruncated && <p role="status" className="text-xs text-on-surface-variant">{t('catalog.products.filters.categoriesTruncated')}</p>}
      </Field>
      <Field error={fieldError('dosage_form')}>
        <Select name="dosage_form" label={t('catalog.products.form.dosageForm')} value={dosageForm} options={withPlaceholder(dosageForms)} onChange={(e) => onChange('dosage_form', e.target.value)} />
      </Field>
      <Field error={fieldError('target_group')}>
        <Select name="target_group" label={t('catalog.products.form.targetGroup')} value={targetGroup} options={withPlaceholder(targetGroups)} onChange={(e) => onChange('target_group', e.target.value)} />
      </Field>
    </div>
  );
};

export default ProductClassificationFields;
