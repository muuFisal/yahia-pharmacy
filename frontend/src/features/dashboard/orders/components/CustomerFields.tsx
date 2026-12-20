import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';

export type CustomerField = 'name' | 'phone' | 'address' | 'notes';

interface Props {
  values: Record<CustomerField, string>;
  errors: Partial<Record<CustomerField, string>>;
  onChange: (field: CustomerField, value: string) => void;
}

export const CustomerFields: React.FC<Props> = ({ values, errors, onChange }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Input label={t('orders.customer.name')} autoComplete="off" value={values.name} error={errors.name} onChange={(e) => onChange('name', e.target.value)} />
      <Input label={t('orders.customer.phone')} dir="ltr" inputMode="tel" autoComplete="off" value={values.phone} error={errors.phone} onChange={(e) => onChange('phone', e.target.value)} />
      <div className="md:col-span-2">
        <Input label={t('orders.customer.address')} textarea rows={2} value={values.address} error={errors.address} onChange={(e) => onChange('address', e.target.value)} />
      </div>
      <div className="md:col-span-2">
        <Input label={t('orders.customer.notes')} textarea rows={2} value={values.notes} error={errors.notes} onChange={(e) => onChange('notes', e.target.value)} />
      </div>
    </div>
  );
};

export default CustomerFields;
