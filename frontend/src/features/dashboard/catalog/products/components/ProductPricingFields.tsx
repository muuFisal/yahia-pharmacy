import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { compareAtError, discountPercent } from '../lib/pricing';

interface Props {
  price: string;
  compareAtPrice: string;
  onChange: (key: 'price' | 'compare_at_price', value: string) => void;
  fieldError: (name: string) => string | undefined;
}

/** Price and original price with a live discount preview and the client-side `original > price` check. */
export const ProductPricingFields: React.FC<Props> = ({ price, compareAtPrice, onChange, fieldError }) => {
  const { t } = useTranslation('dashboard');
  const invalidPair = compareAtError(price, compareAtPrice);
  const percent = discountPercent(price, compareAtPrice);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input
        label={t('catalog.products.form.price')}
        inputMode="decimal"
        dir="ltr"
        value={price}
        onChange={(e) => onChange('price', e.target.value)}
        error={fieldError('price')}
        required
      />
      <div className="flex flex-col gap-1.5">
        <Input
          label={t('catalog.products.form.compareAt')}
          inputMode="decimal"
          dir="ltr"
          value={compareAtPrice}
          onChange={(e) => onChange('compare_at_price', e.target.value)}
          error={invalidPair ? undefined : fieldError('compare_at_price')}
        />
        {invalidPair && <span role="alert" className="text-caption font-caption text-error">{t('catalog.products.form.compareAtError')}</span>}
        <p className="text-xs text-on-surface-variant">{t('catalog.products.form.compareAtHint')}</p>
        {percent !== null && <p className="text-xs font-semibold text-primary">{t('catalog.products.form.discount', { percent })}</p>}
      </div>
    </div>
  );
};

export default ProductPricingFields;
