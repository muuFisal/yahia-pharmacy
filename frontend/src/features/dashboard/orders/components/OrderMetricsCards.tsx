import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ordersApi } from '../api/orders.api';
import type { OrderMetrics } from '../api/orders.types';

const CARDS = [
  { key: 'today_count', icon: 'today' },
  { key: 'new_count', icon: 'notifications_active' },
  { key: 'delivered_this_month', icon: 'local_shipping' },
  { key: 'delivered_revenue_this_month', icon: 'payments' },
] as const;

interface Props {
  /** Changing it refetches (after a manual refresh or when the new-order count moves). */
  refreshKey: number;
  money: (amount: string) => string;
}

/** KPI cards for the orders list. Rendered only for `orders.orders.view_stats`. */
export const OrderMetricsCards: React.FC<Props> = ({ refreshKey, money }) => {
  const { t, i18n } = useTranslation('dashboard');
  const [metrics, setMetrics] = useState<OrderMetrics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    ordersApi
      .metrics()
      .then((data) => {
        if (!alive) return;
        setMetrics(data);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const number = new Intl.NumberFormat(i18n.language);
  const show = (key: (typeof CARDS)[number]['key']): string => {
    if (!metrics) return '-';
    return key === 'delivered_revenue_this_month' ? money(metrics[key]) : number.format(metrics[key]);
  };

  return (
    <section data-testid="order-metrics" aria-label={t('orders.metrics.title')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {failed && <p role="alert" className="col-span-full text-xs text-error">{t('orders.metrics.failed')}</p>}
      {CARDS.map(({ key, icon }) => (
        <div key={key} className="flex flex-col gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-semibold">{t(`orders.metrics.${key}`)}</span>
            <span aria-hidden="true" className="material-symbols-outlined text-icon-md">{icon}</span>
          </div>
          <span className="text-2xl font-bold text-on-surface" dir="auto">{show(key)}</span>
        </div>
      ))}
    </section>
  );
};

export default OrderMetricsCards;
