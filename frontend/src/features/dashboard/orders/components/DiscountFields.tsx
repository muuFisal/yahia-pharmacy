import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { cn } from '@/lib/cn';
import type { OrderDiscountType } from '../api/orders.types';

interface Props {
  type: '' | OrderDiscountType;
  value: string;
  onType: (type: '' | OrderDiscountType) => void;
  onValue: (value: string) => void;
  error?: string;
}

const TYPES: Array<'' | OrderDiscountType> = ['', 'fixed', 'percent'];

/** The discount as one section: type and value travel together (both set, or both empty). */
export const DiscountFields: React.FC<Props> = ({ type, value, onType, onValue, error }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t('orders.discount.type')} className="flex flex-wrap gap-2">
        {TYPES.map((option) => (
          <button
            key={option || 'none'}
            type="button"
            aria-pressed={type === option}
            onClick={() => {
              onType(option);
              if (option === '') onValue('');
            }}
            className={cn(
              'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
              type === option ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface-variant hover:bg-surface-container-low',
            )}
          >
            {t(`orders.discount.${option || 'none'}`)}
          </button>
        ))}
      </div>
      {type !== '' && (
        <Input
          label={t(type === 'percent' ? 'orders.discount.valuePercent' : 'orders.discount.valueFixed')}
          dir="ltr"
          inputMode="decimal"
          value={value}
          onChange={(e) => onValue(e.target.value)}
          error={error}
        />
      )}
      {type === '' && error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
};

export default DiscountFields;
