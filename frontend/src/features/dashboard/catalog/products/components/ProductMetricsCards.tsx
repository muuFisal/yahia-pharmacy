import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { productsApi } from '../api/products.api';
import type { ProductMetrics } from '../api/products.types';

const CARDS = [
  { key: 'total', icon: 'inventory_2' },
  { key: 'active', icon: 'check_circle' },
  { key: 'out_of_stock', icon: 'production_quantity_limits' },
  { key: 'on_offer', icon: 'sell' },
  { key: 'requires_prescription', icon: 'medication' },
] as const;

interface Props {
  /** Changing it refetches (after a delete or restore). */
  refreshKey: number;
}

/** KPI cards: the figure plus a pure-CSS bar showing its share of all products. Rendered only for `view_stats`. */
export const ProductMetricsCards: React.FC<Props> = ({ refreshKey }) => {
  const { t, i18n } = useTranslation('dashboard');
  const [metrics, setMetrics] = useState<ProductMetrics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    productsApi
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
  return (
    <section data-testid="product-metrics" aria-label={t('catalog.products.metrics.title')} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {failed && <p role="alert" className="col-span-full text-xs text-error">{t('catalog.products.metrics.failed')}</p>}
      {CARDS.map(({ key, icon }) => {
        const value = metrics?.[key];
        const share = metrics && metrics.total > 0 && value !== undefined ? Math.round((value / metrics.total) * 100) : 0;
        return (
          <div key={key} className="flex flex-col gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-xs font-semibold">{t(`catalog.products.metrics.${key}`)}</span>
              <span aria-hidden="true" className="material-symbols-outlined text-icon-md">{icon}</span>
            </div>
            <span className="text-2xl font-bold text-on-surface" dir="ltr">{value === undefined ? '-' : number.format(value)}</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-container-high" aria-hidden="true">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${share}%` }} />
            </div>
          </div>
        );
      })}
    </section>
  );
};

export default ProductMetricsCards;
