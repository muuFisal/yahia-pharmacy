import React from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  subtotal: string;
  discountAmount: string;
  deliveryFee: string;
  total: string;
  money: (amount: string) => string;
  /** True for the live preview of an unsaved edit; the server computes the stored totals. */
  isPreview?: boolean;
}

export const OrderTotalsPanel: React.FC<Props> = ({ subtotal, discountAmount, deliveryFee, total, money, isPreview = false }) => {
  const { t } = useTranslation('dashboard');
  const rows: Array<[string, string, string]> = [
    ['subtotal', t('orders.totals.subtotal'), money(subtotal)],
    ['discount', t('orders.totals.discount'), `- ${money(discountAmount)}`],
    ['delivery', t('orders.totals.delivery'), money(deliveryFee)],
  ];
  return (
    <dl className="flex flex-col gap-2 rounded-2xl bg-surface-container-low p-4" data-testid="order-totals">
      {rows.map(([key, label, amount]) => (
        <div key={key} className="flex items-center justify-between gap-4 text-sm">
          <dt className="text-on-surface-variant">{label}</dt>
          <dd dir="ltr" data-testid={`totals-${key}`} className="font-semibold text-on-surface">{amount}</dd>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 border-t border-outline-variant/30 pt-2">
        <dt className="font-bold text-on-surface">{t('orders.totals.total')}</dt>
        <dd dir="ltr" data-testid="totals-total" className="text-lg font-bold text-primary">{money(total)}</dd>
      </div>
      {isPreview && <p className="text-xs text-on-surface-variant">{t('orders.totals.previewHint')}</p>}
    </dl>
  );
};

export default OrderTotalsPanel;
