import React, { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useCatalogDisplay } from '@/features/website/catalog/lib/useCatalogDisplay';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { productsApi } from '../api/products.api';
import { NO_FILTERS, type Product, type ProductFilters as Filters } from '../api/products.types';
import { ProductFilters } from '../components/ProductFilters';
import { ProductMetricsCards } from '../components/ProductMetricsCards';
import { ProductsTable } from '../components/ProductsTable';
import { useCategoryOptions } from '../lib/useProductOptions';

export const ProductsListPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const { money } = useCatalogDisplay();
  const categories = useCategoryOptions();
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [metricsTick, setMetricsTick] = useState(0);
  const search = useDebounce(searchText.trim());

  const query = useMemo(() => ({ ...filters, search }), [filters, search]);
  const list = useRecordList<Product, typeof query>(
    ({ status, page, ...rest }) => productsApi.list({ status, page, filters: rest }),
    query,
  );

  const onDone = useCallback(() => {
    list.reload();
    setMetricsTick((n) => n + 1);
  }, [list]);
  const mutations = useRowMutations<Product>({
    run: (action: RowAction, product) => {
      if (action === 'delete') return productsApi.remove(product.id);
      if (action === 'force') return productsApi.forceDelete(product.id);
      return productsApi.restore(product.id);
    },
    messages: { delete: t('catalog.products.toast.deleted'), force: t('catalog.products.toast.forceDeleted'), restore: t('catalog.products.toast.restored') },
    onDone,
  });

  const abilities = {
    edit: hasPermission(PERMISSIONS.CATALOG.PRODUCTS_UPDATE) && hasPermission(PERMISSIONS.CATALOG.PRODUCTS_VIEW),
    delete: hasPermission(PERMISSIONS.CATALOG.PRODUCTS_DELETE),
    restore: hasPermission(PERMISSIONS.CATALOG.PRODUCTS_RESTORE),
    forceDelete: hasPermission(PERMISSIONS.CATALOG.PRODUCTS_FORCE_DELETE),
  };
  const filtered = search !== '' || Object.values(filters).some((v) => v !== '');
  const emptyMessage = list.status === 'trashed' ? t('catalog.products.emptyTrash') : filtered ? t('catalog.products.emptyFiltered') : t('catalog.products.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="medication"
        title={t('catalog.products.title')}
        subtitle={t('catalog.products.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={onDone} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.CATALOG.PRODUCTS_CREATE) && (
              <Link to="/admin/dashboard/catalog/products/new"><Button type="button">{t('catalog.products.new')}</Button></Link>
            )}
          </>
        }
      />
      {hasPermission(PERMISSIONS.CATALOG.PRODUCTS_VIEW_STATS) && <ProductMetricsCards refreshKey={metricsTick} />}
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <ProductFilters
        searchText={searchText}
        onSearchText={setSearchText}
        filters={filters}
        onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
        categoryOptions={categories.options}
        categoriesTruncated={categories.truncated}
        categoriesError={categories.error}
      />
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('catalog.products.forbidden')} failedMessage={t('catalog.products.loadFailed')} onRetry={list.reload} />
      ) : (
        <ProductsTable rows={list.items} isLoading={list.isLoading} emptyMessage={emptyMessage} abilities={abilities} onAction={mutations.request} money={money} />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('catalog.products.confirm.forceTitle') : t('catalog.products.confirm.deleteTitle')}
        message={t(isForce ? 'catalog.products.confirm.forceMessage' : 'catalog.products.confirm.deleteMessage', { name: confirming?.row.name ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default ProductsListPage;
