import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import type { OrderStatusValue } from '../api/orders.types';

/** One distinct design-token tone per status (no hex values). */
const TONES: Record<OrderStatusValue, string> = {
  new: 'bg-warning-accent/10 text-warning dark:text-warning border-warning-accent/30',
  confirmed: 'bg-info-accent/10 text-info dark:text-info border-info-accent/30',
  delivered: 'bg-success-accent/10 text-success dark:text-success border-success-accent/30',
  cancelled: 'bg-error-accent/10 text-error border-error-accent/30',
};

export const OrderStatusBadge: React.FC<{ status: OrderStatusValue; className?: string }> = ({ status, className }) => {
  const { t } = useTranslation('dashboard');
  return (
    <span
      data-testid={`order-status-${status}`}
      className={cn('inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold shadow-xs', TONES[status], className)}
    >
      {t(`orders.status.${status}`)}
    </span>
  );
};

export default OrderStatusBadge;
