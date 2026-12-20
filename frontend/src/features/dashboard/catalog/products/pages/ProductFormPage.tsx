import React, { useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Input } from '@/components/ui/Input/Input';
import { ImageField } from '@/features/dashboard/components/ImageField';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { useFormPage } from '@/hooks/useFormPage';
import { productsApi } from '../api/products.api';
import type { Product } from '../api/products.types';
import { ProductClassificationFields } from '../components/ProductClassificationFields';
import { ProductFlagsFields } from '../components/ProductFlagsFields';
import { ProductGalleryManager } from '../components/ProductGalleryManager';
import { ProductLocaleFields, type ProductTextKey } from '../components/ProductLocaleFields';
import { ProductPricingFields } from '../components/ProductPricingFields';
import { compareAtError } from '../lib/pricing';
import { EMPTY_PRODUCT, fromProduct, toFormData, type ProductFormValues } from '../lib/productForm';
import { useCategoryOptions } from '../lib/useProductOptions';
import { slugify, SLUG_MAX_LENGTH } from '../../shared/slugify';

const LIST_PATH = '/admin/dashboard/catalog/products';
const SHOWN_FIELDS = [
  'slug', 'name', 'description', 'active_ingredient', 'brand', 'category_id', 'price', 'compare_at_price',
  'dosage_form', 'target_group', 'image', 'remove_image',
];
const SUGGEST_FROM = 'en';
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const ProductFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const productId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const categories = useCategoryOptions();
  const slugTouched = useRef(false);
  const form = useFormPage<ProductFormValues>({
    initial: EMPTY_PRODUCT,
    load: productId === null ? undefined : () => productsApi.get(productId).then(fromProduct),
  });
  const { values, setValue, submitError } = form;
  const fieldError = (name: string) => submitError?.getFieldError(name);

  const onText = (key: ProductTextKey, locale: string, value: string) => {
    setValue(key, { ...values[key], [locale]: value });
    // Suggest the slug from the English name until the admin edits it (create only; an existing slug is never rewritten).
    if (key === 'name' && locale === SUGGEST_FROM && productId === null && !slugTouched.current) {
      setValue('slug', slugify(value));
    }
  };

  const invalidPrices = compareAtError(values.price, values.compare_at_price);

  const onSubmit = () => {
    if (invalidPrices) return;
    const body = toFormData(values, locales.map((l) => l.code));
    const run = () => (productId === null ? productsApi.create(body) : productsApi.update(productId, body));
    const redirect = (saved: Product) => (productId === null ? `${LIST_PATH}/${saved.id}/edit` : LIST_PATH);
    void form.submit(run, t(productId === null ? 'dashboard:catalog.products.toast.created' : 'dashboard:catalog.products.toast.updated'), redirect);
  };

  const loadMessage = form.loadError ? (form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')) : null;

  return (
    <FormPageShell
      title={t(productId === null ? 'dashboard:catalog.products.form.createTitle' : 'dashboard:catalog.products.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:catalog.products.form.basicSection')} description={t('dashboard:catalog.products.form.basicDescription')}>
        <div className="flex flex-col gap-4">
          <ProductLocaleFields values={values} onChange={onText} locales={locales} fieldError={fieldError} submitError={submitError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Input
                label={t('dashboard:catalog.products.form.slug')}
                dir="ltr"
                maxLength={SLUG_MAX_LENGTH}
                value={values.slug}
                onChange={(e) => {
                  slugTouched.current = true;
                  setValue('slug', e.target.value);
                }}
                onBlur={() => setValue('slug', slugify(values.slug))}
                error={fieldError('slug')}
                required
              />
              <p className="text-xs text-on-surface-variant">{t('dashboard:catalog.products.form.slugHint')}</p>
            </div>
            {productId !== null && (
              <Input label={t('dashboard:catalog.products.form.sku')} dir="ltr" value={values.sku} readOnly />
            )}
          </div>
        </div>
      </FormSection>
      <FormSection title={t('dashboard:catalog.products.form.pricingSection')} description={t('dashboard:catalog.products.form.pricingDescription')}>
        <ProductPricingFields
          price={values.price}
          compareAtPrice={values.compare_at_price}
          onChange={(key, value) => setValue(key, value)}
          fieldError={fieldError}
        />
      </FormSection>
      <FormSection title={t('dashboard:catalog.products.form.classificationSection')} description={t('dashboard:catalog.products.form.classificationDescription')}>
        <ProductClassificationFields
          categoryId={values.category_id}
          dosageForm={values.dosage_form}
          targetGroup={values.target_group}
          categoryOptions={categories.options}
          categoriesLoaded={categories.loaded}
          categoriesTruncated={categories.truncated}
          categoriesError={categories.error}
          currentCategoryName={values.category_name}
          onChange={(key, value) => setValue(key, value)}
          fieldError={fieldError}
        />
      </FormSection>
      <FormSection title={t('dashboard:catalog.products.form.flagsSection')} description={t('dashboard:catalog.products.form.flagsDescription')}>
        <ProductFlagsFields values={values} onChange={(key, value) => setValue(key, value)} />
      </FormSection>
      <FormSection title={t('dashboard:catalog.products.form.imageSection')} description={t('dashboard:catalog.products.form.imageDescription')}>
        <ImageField
          label={t('dashboard:catalog.products.form.image')}
          value={values.image}
          onChange={(v) => setValue('image', v)}
          accept={IMAGE_TYPES}
          error={fieldError('image')}
        />
      </FormSection>
      {productId !== null && !form.isLoading && (
        <FormSection title={t('dashboard:catalog.products.gallery.title')} description={t('dashboard:catalog.products.gallery.description')}>
          <ProductGalleryManager productId={productId} initial={values.gallery} />
        </FormSection>
      )}
    </FormPageShell>
  );
};

export default ProductFormPage;
