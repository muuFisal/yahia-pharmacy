import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Card } from '@/components/ui/Card/Card';
import { PERMISSIONS } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { useDashboard } from '../../context/DashboardContext';
import { OrderMetricsCards } from '../../orders/components/OrderMetricsCards';
import { useOrderMoney } from '../../orders/lib/formatOrderMoney';
import { ProductMetricsCards } from '../../catalog/products/components/ProductMetricsCards';

export const DashboardOverview: React.FC = () => {
  const { t } = useTranslation();
  const { adminProfile } = useDashboard();

  const { hasPermission } = usePermissions();
  const money = useOrderMoney();
  const canSeeOrders = hasPermission(PERMISSIONS.ORDERS.VIEW_STATS);
  const canSeeProducts = hasPermission(PERMISSIONS.CATALOG.PRODUCTS_VIEW_STATS);
  // Bumping the key makes both metric groups fetch again (the cards reload on a new refreshKey).
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      {/* Solid brand surface + derived on-primary (applyColors / SeoHeadRenderer): AA contrast for any client colour. */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl bg-primary text-on-primary shadow-xl">
        <div>
          <h1 className="text-2xl font-bold font-primary mb-1">
            {t('dashboard:welcome', { name: adminProfile.name })} <span aria-hidden="true">👋</span>
          </h1>
          <p className="text-sm">
            {t('dashboard:welcomeSubtitle')}
          </p>
        </div>
        {(canSeeOrders || canSeeProducts) && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setRefreshKey((n) => n + 1)}
            className="self-start sm:self-center bg-on-primary text-primary hover:bg-on-primary hover:text-primary hover:opacity-90">
            {t('dashboard:rowActions.refresh')}
          </Button>
        )}
      </div>

      {canSeeOrders && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-on-surface">{t('dashboard:overview.ordersTitle')}</h2>
          <OrderMetricsCards refreshKey={refreshKey} money={money} />
        </section>
      )}

      {canSeeProducts && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-on-surface">{t('dashboard:overview.productsTitle')}</h2>
          <ProductMetricsCards refreshKey={refreshKey} />
        </section>
      )}

      {!canSeeOrders && !canSeeProducts && (
        <Card className="p-6" data-testid="overview-empty">
          <div className="flex flex-col items-center justify-center py-12 text-center text-on-surface-variant">
            <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center mb-3 text-on-surface-variant">
              <span className="material-symbols-outlined text-3xl">query_stats</span>
            </div>
            <p className="font-medium text-on-surface">{t('dashboard:overview.emptyTitle')}</p>
            <p className="text-xs text-on-surface-variant max-w-sm mt-1">{t('dashboard:overview.emptyDesc')}</p>
          </div>
        </Card>
      )}
    </div>
  );
};

export default DashboardOverview;
