import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { ordersApi } from '../api/orders.api';
import { NO_ORDER_FILTERS, type OrderFilters as Filters, type OrderListItem } from '../api/orders.types';
import { OrderFilters } from '../components/OrderFilters';
import { OrderMetricsCards } from '../components/OrderMetricsCards';
import { OrderStatusTabs } from '../components/OrderStatusTabs';
import { OrdersTable } from '../components/OrdersTable';
import { useNewOrders } from '../context/NewOrdersContext';
import { useChimeMuted } from '../hooks/useChimeMuted';
import { useOrderMoney } from '../lib/formatOrderMoney';
import { Link } from 'react-router-dom';

export const OrdersListPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const money = useOrderMoney();
  const { count: newCount, arrivals } = useNewOrders();
  const { muted, toggle } = useChimeMuted();
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_ORDER_FILTERS);
  const [refreshTick, setRefreshTick] = useState(0);
  const search = useDebounce(searchText.trim());

  const query = useMemo(() => ({ ...filters, search }), [filters, search]);
  // Orders have no trash: the hook's active/trashed scope is unused and the status tab is a filter.
  const list = useRecordList<OrderListItem, typeof query>(({ page, status: _scope, ...rest }) => ordersApi.list({ page, filters: rest }), query);

  // A new order arrived while this page is open: reload the current page (filters and page kept).
  // The KPIs follow through `refreshKey`. The ref skips arrivals that happened before this mount.
  const seenArrivals = useRef(arrivals);
  const { reload } = list;
  useEffect(() => {
    if (arrivals === seenArrivals.current) return;
    seenArrivals.current = arrivals;
    reload();
  }, [arrivals, reload]);

  const refresh = useCallback(() => {
    list.reload();
    setRefreshTick((n) => n + 1);
  }, [list]);

  const setFilter = <K extends 'source' | 'date_from' | 'date_to'>(key: K, value: Filters[K]) =>
    setFilters((current) => {
      const next = { ...current, [key]: value };
      // The API rejects an end date before the start date: drop the stale end date instead of failing.
      if (key === 'date_from' && next.date_to && value && value > next.date_to) next.date_to = '';
      return next;
    });

  const filtered = search !== '' || filters.orderStatus !== '' || filters.source !== '' || filters.date_from !== '' || filters.date_to !== '';
  const emptyMessage = filtered ? t('orders.emptyFiltered') : t('orders.empty');
  const canSeeStats = hasPermission(PERMISSIONS.ORDERS.VIEW_STATS);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="receipt_long"
        title={t('orders.title')}
        subtitle={t('orders.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              aria-pressed={muted}
              aria-label={t(muted ? 'orders.sound.unmute' : 'orders.sound.mute')}
              title={t(muted ? 'orders.sound.unmute' : 'orders.sound.mute')}
              onClick={toggle}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">{muted ? 'volume_off' : 'volume_up'}</span>
            </Button>
            <Button type="button" variant="outline" onClick={refresh} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.ORDERS.CREATE) && (
              <Link to="/admin/dashboard/orders/new" className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary">{t('orders.manual.cta')}</Link>
            )}
          </>
        }
      />
      {canSeeStats && <OrderMetricsCards refreshKey={refreshTick + newCount} money={money} />}
      <OrderStatusTabs value={filters.orderStatus} onChange={(status) => setFilters((current) => ({ ...current, orderStatus: status }))} />
      <OrderFilters searchText={searchText} onSearchText={setSearchText} filters={filters} onChange={setFilter} />
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('orders.forbidden')} failedMessage={t('orders.loadFailed')} onRetry={list.reload} />
      ) : (
        <OrdersTable rows={list.items} isLoading={list.isLoading} emptyMessage={emptyMessage} money={money} />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
    </div>
  );
};

export default OrdersListPage;
