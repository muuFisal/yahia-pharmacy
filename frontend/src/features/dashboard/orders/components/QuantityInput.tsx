import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { clampQuantity, MAX_QUANTITY } from '../lib/orderForm';

interface Props {
  value: number;
  name: string;
  onChange: (quantity: number) => void;
}

/** While typing, the raw text is kept so the field can be emptied before a new number is entered; blur settles on the stored value. */
export const QuantityInput: React.FC<Props> = ({ value, name, onChange }) => {
  const { t } = useTranslation('dashboard');
  const [draft, setDraft] = useState<string | null>(null);
  // A draft that no longer matches the stored value (the form was reset) is dropped.
  const shown = draft !== null && (draft === '' || Number(draft) === value) ? draft : String(value);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={1}
      max={MAX_QUANTITY}
      aria-label={t('orders.items.quantityFor', { name })}
      value={shown}
      onChange={(e) => {
        const next = e.target.valueAsNumber;
        if (!Number.isFinite(next)) {
          setDraft(e.target.value);
          return;
        }
        const clamped = clampQuantity(next);
        setDraft(clamped !== next ? String(clamped) : e.target.value);
        onChange(clamped);
      }}
      onBlur={() => setDraft(null)}
      className="w-20 rounded-xl border border-field-border dark:border-field-border bg-input-surface dark:bg-input-surface px-3 py-2 text-on-surface focus:border-primary focus:outline-hidden focus:ring-4 focus:ring-primary/10"
    />
  );
};

export default QuantityInput;
