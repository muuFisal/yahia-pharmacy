import React from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui/Switch/Switch';
import type { ProductFormValues } from '../lib/productForm';

export type ProductFlagKey = 'requires_prescription' | 'in_stock' | 'is_best_seller' | 'is_new' | 'is_active';
const FLAGS: readonly ProductFlagKey[] = ['is_active', 'in_stock', 'requires_prescription', 'is_best_seller', 'is_new'];

interface Props {
  values: Pick<ProductFormValues, ProductFlagKey>;
  onChange: (key: ProductFlagKey, value: boolean) => void;
}

export const ProductFlagsFields: React.FC<Props> = ({ values, onChange }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FLAGS.map((key) => (
        <Switch
          key={key}
          label={t(`catalog.products.flags.${key}`)}
          description={t(`catalog.products.flags.${key}Description`)}
          checked={values[key]}
          onChange={(v) => onChange(key, v)}
        />
      ))}
    </div>
  );
};

export default ProductFlagsFields;
