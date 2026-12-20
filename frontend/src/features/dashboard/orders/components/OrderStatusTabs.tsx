import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { ORDER_STATUSES, type OrderFilters } from '../api/orders.types';

const TABS: Array<OrderFilters['orderStatus']> = ['', ...ORDER_STATUSES];

interface Props {
  value: OrderFilters['orderStatus'];
  onChange: (value: OrderFilters['orderStatus']) => void;
}

/** All / New / Confirmed / Delivered / Cancelled, with the same keyboard model as the Active/Trash switcher. */
export const OrderStatusTabs: React.FC<Props> = ({ value, onChange }) => {
  const { t, i18n } = useTranslation('dashboard');
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const rtl = i18n.dir() === 'rtl';

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: number;
    if (e.key === forward) next = (index + 1) % TABS.length;
    else if (e.key === backward) next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    onChange(TABS[next]);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={t('orders.tabs.label')} className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-1">
      {TABS.map((tab, index) => {
        const selected = tab === value;
        return (
          <button
            key={tab || 'all'}
            type="button"
            role="tab"
            ref={(el) => {
              refs.current[index] = el;
            }}
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            onKeyDown={(e) => onKeyDown(e, index)}
            onClick={() => onChange(tab)}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              selected ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-variant',
            )}
          >
            {t(`orders.tabs.${tab || 'all'}`)}
          </button>
        );
      })}
    </div>
  );
};

export default OrderStatusTabs;
