import React from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminOrder } from '../api/orders.types';

/** Brand details printed on the invoice, all from the storefront settings. */
export interface InvoiceBrand {
  name: string;
  logo: string | null;
  tagline: string | null;
  phones: string[];
  address: string | null;
}

export interface InvoiceLayoutProps {
  order: AdminOrder;
  brand: InvoiceBrand;
  dir: 'rtl' | 'ltr';
  /** Amount with the currency label, always two decimals. */
  money: (amount: string) => string;
  /** Amount without the currency label (used where space is tight). */
  plain: (amount: string) => string;
  /** The order time in the business timezone. */
  dateText: string;
}

export const InvoiceWatermark: React.FC = () => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="invoice-watermark" data-testid="invoice-watermark" aria-hidden="true">
      {t('orders.invoice.cancelled')}
    </div>
  );
};

export const InvoiceLogo: React.FC<{ brand: InvoiceBrand; className: string }> = ({ brand, className }) => {
  const [failed, setFailed] = React.useState(false);
  if (!brand.logo || failed) return null;
  return <img src={brand.logo} alt={brand.name} className={className} onError={() => setFailed(true)} />;
};

const percentLabel = (value: string | null): string => {
  const n = Number(value);
  return Number.isFinite(n) ? `${Number(n.toFixed(2))}%` : '';
};

/** Subtotal, discount (only when above zero), delivery fee and total. */
export const InvoiceTotals: React.FC<{ order: AdminOrder; money: (amount: string) => string }> = ({ order, money }) => {
  const { t } = useTranslation('dashboard');
  const hasDiscount = Number(order.discount_amount) > 0;
  const percent = hasDiscount && order.discount_type === 'percent' ? percentLabel(order.discount_value) : '';

  const row = (testId: string, label: string, value: string, strong = false) => (
    <div data-testid={testId} className={`flex items-baseline justify-between gap-2 ${strong ? 'border-t border-solid pt-1 font-bold' : ''}`}>
      <span>{label}</span>
      <bdi>{value}</bdi>
    </div>
  );

  return (
    <div className="space-y-0.5">
      {row('invoice-subtotal', t('orders.invoice.subtotal'), money(order.subtotal))}
      {hasDiscount &&
        row(
          'invoice-discount',
          percent ? `${t('orders.invoice.discount')} (${percent})` : t('orders.invoice.discount'),
          `- ${money(order.discount_amount)}`,
        )}
      {row('invoice-delivery', t('orders.invoice.delivery'), money(order.delivery_fee))}
      {row('invoice-total', t('orders.invoice.total'), money(order.total), true)}
    </div>
  );
};
