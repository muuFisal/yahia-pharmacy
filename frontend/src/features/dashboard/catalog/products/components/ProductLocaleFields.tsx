import type { ApiError } from '@/lib/api/errors';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { LocaleTabs } from '@/features/dashboard/components/LocaleTabs';
import { useLocaleTabs } from '@/features/dashboard/components/useLocaleTabs';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { ProductFormValues } from '../lib/productForm';

export type ProductTextKey = 'name' | 'description' | 'active_ingredient' | 'brand';
const KEYS: readonly ProductTextKey[] = ['name', 'description', 'active_ingredient', 'brand'];
const MAX: Record<ProductTextKey, number> = { name: 200, description: 5000, active_ingredient: 200, brand: 100 };
const LABEL: Record<ProductTextKey, string> = {
  name: 'name',
  description: 'descriptionField',
  active_ingredient: 'activeIngredient',
  brand: 'brand',
};

interface Props {
  values: ProductFormValues;
  onChange: (key: ProductTextKey, locale: string, value: string) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  /** The failed-submit error object; a new identity means a new failed submit. */
  /** The last failed submit: a new error object makes the tabs jump to the first locale with an error. */
  submitError: ApiError | null;
}

/** One tab per active locale with that locale's name, description, active ingredient and brand. */
export const ProductLocaleFields: React.FC<Props> = ({ values, onChange, locales, fieldError, submitError }) => {
  const { t } = useTranslation('dashboard');
  const errorOf = (key: ProductTextKey, l: LocaleInfo) => fieldError(`${key}.${l.code}`) ?? (l.isDefault ? fieldError(key) : undefined);
  const hasError = (l: LocaleInfo) => KEYS.some((key) => errorOf(key, l) !== undefined);
  const { locale, setActive } = useLocaleTabs(locales, submitError, hasError);

  return (
    <div className="flex flex-col gap-4">
      <LocaleTabs locales={locales} active={locale.code} onChange={setActive} hasError={hasError} label={t('catalog.products.localeTabs')}>
      {KEYS.map((key) => (
        <Input
          key={`${key}-${locale.code}`}
          label={`${t(`catalog.products.form.${LABEL[key]}`)} (${locale.nativeName})`}
          dir={locale.direction}
          maxLength={MAX[key]}
          value={values[key][locale.code] ?? ''}
          onChange={(e) => onChange(key, locale.code, e.target.value)}
          error={errorOf(key, locale)}
          required={key === 'name' && locale.isDefault}
          textarea={key === 'description'}
          rows={key === 'description' ? 5 : undefined}
        />
      ))}
      </LocaleTabs>
    </div>
  );
};

export default ProductLocaleFields;
