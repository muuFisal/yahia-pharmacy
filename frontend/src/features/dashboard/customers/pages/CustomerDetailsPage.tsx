import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card/Card';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { Skeleton } from '@/components/ui/Skeleton/Skeleton';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { ApiError, toApiError } from '@/lib/api/errors';
import { toWhatsAppHref } from '@/lib/whatsapp';
import type { Pagination as PaginationData } from '@/types/api';
import { OrdersTable } from '@/features/dashboard/orders/components/OrdersTable';
import { useOrderDateFormat } from '@/features/dashboard/orders/lib/formatOrderDate';
import { useOrderMoney } from '@/features/dashboard/orders/lib/formatOrderMoney';
import { customersApi } from '../api/customers.api';
import type { CustomerDetails } from '../api/customers.types';

const STATS = ['orders_count', 'delivered_count', 'delivered_total', 'last_order_at'] as const;

/** `/customers/:id`: a non-numeric id is a 404 without any request; each id gets a fresh view (no stale customer, page or error). */
export const CustomerDetailsPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { id } = useParams();
  const customerId = /^\d+$/.test(id ?? '') ? Number(id) : NaN;
  if (!Number.isSafeInteger(customerId) || customerId <= 0) {
    return (
      <ListFeedback
        error={new ApiError('Not found', 404, 'RESOURCE_NOT_FOUND')}
        forbiddenMessage={t('customers.details.forbidden')}
        failedMessage={t('customers.details.notFound')}
      />
    );
  }
  return <CustomerDetailsView key={customerId} customerId={customerId} />;
};

const CustomerDetailsView: React.FC<{ customerId: number }> = ({ customerId }) => {
  const { t, i18n } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  const money = useOrderMoney();

  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => {
    setOrdersLoading(true);
    setTick((n) => n + 1);
  }, []);
  const changePage = (next: number): void => {
    setOrdersLoading(true);
    setPage(next);
  };

  useEffect(() => {
    let alive = true;
    customersApi
      .get(customerId, page)
      .then((result) => {
        if (!alive) return;
        setCustomer(result.customer);
        setPagination(result.pagination);
        setLoadError(null);
        setOrdersLoading(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setLoadError(toApiError(e));
        setOrdersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [customerId, page, tick]);

  if (loadError && !customer) {
    return (
      <ListFeedback
        error={loadError}
        forbiddenMessage={t('customers.details.forbidden')}
        failedMessage={loadError.status === 404 ? t('customers.details.notFound') : t('customers.details.loadFailed')}
        onRetry={reload}
      />
    );
  }
  if (!customer) return <Card className="p-6"><Skeleton lines={6} /></Card>;

  const whatsapp = toWhatsAppHref(customer.phone);
  const statValue = (key: (typeof STATS)[number]): string => {
    if (key === 'delivered_total') return money(customer.delivered_total);
    if (key === 'last_order_at') return customer.last_order_at ? formatOrderDate(customer.last_order_at, i18n.language) : '-';
    return String(customer[key]);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="person"
        title={customer.name}
        subtitle={customer.phone}
        actions={
          <>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/30 px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">chat</span>
                {t('customers.details.whatsapp')}
              </a>
            )}
            <Link to="/admin/dashboard/customers" className="inline-flex items-center rounded-xl px-4 py-2 text-sm font-semibold text-primary hover:underline">{t('customers.details.back')}</Link>
          </>
        }
      />
      <section aria-label={t('customers.details.summary')} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STATS.map((key) => (
          <Card key={key} data-testid={`customer-stat-${key}`} className="flex flex-col gap-1 p-4">
            <span className="text-sm text-on-surface-variant">{t(`customers.stats.${key}`)}</span>
            <span dir="auto" className="text-xl font-bold text-on-surface">{statValue(key)}</span>
          </Card>
        ))}
      </section>
      <Card className="flex flex-col gap-1 p-4">
        <span className="text-sm text-on-surface-variant">{t('customers.details.lastAddress')}</span>
        <span className="text-on-surface">{customer.last_address || '-'}</span>
      </Card>
      <h2 className="font-semibold text-on-surface">{t('customers.details.orders')}</h2>
      {loadError ? (
        <ListFeedback error={loadError} forbiddenMessage={t('customers.details.forbidden')} failedMessage={t('customers.details.loadFailed')} onRetry={reload} />
      ) : (
        <OrdersTable rows={customer.orders} isLoading={ordersLoading} emptyMessage={t('customers.details.noOrders')} money={money} hideCustomer />
      )}
      {pagination && <Pagination currentPage={pagination.current_page} totalPages={pagination.last_page} onPageChange={changePage} />}
    </div>
  );
};

export default CustomerDetailsPage;
