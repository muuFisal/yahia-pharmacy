import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { useDebounce } from '@/hooks/useDebounce';
import { useRecordList } from '@/hooks/useRecordList';
import { useOrderMoney } from '@/features/dashboard/orders/lib/formatOrderMoney';
import { customersApi } from '../api/customers.api';
import { DESC_FIRST_SORT_KEYS, type CustomerListItem, type CustomerSortKey, type SortDirection } from '../api/customers.types';
import { CustomersTable } from '../components/CustomersTable';

export const CustomersListPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const money = useOrderMoney();
  const [searchText, setSearchText] = useState('');
  const [sort, setSort] = useState<{ key: CustomerSortKey | ''; direction: SortDirection }>({ key: '', direction: 'asc' });
  const search = useDebounce(searchText.trim());

  const query = useMemo(() => ({ search, sort: sort.key, direction: sort.direction }), [search, sort]);
  // Customers have no trash: the hook's active/trashed scope is unused. Changing search or sort returns to page 1.
  const list = useRecordList<CustomerListItem, typeof query>(({ page, status: _scope, ...filters }) => customersApi.list({ page, filters }), query);

  // First click: text columns ascending, numeric / date columns descending. Clicking the active column flips it.
  const onSort = (key: CustomerSortKey): void =>
    setSort((current) => {
      if (current.key === key) return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
      return { key, direction: DESC_FIRST_SORT_KEYS.includes(key) ? 'desc' : 'asc' };
    });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="group"
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        actions={<Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>}
      />
      <div className="max-w-md">
        <Input type="search" aria-label={t('customers.searchLabel')} placeholder={t('customers.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
      </div>
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('customers.forbidden')} failedMessage={t('customers.loadFailed')} onRetry={list.reload} />
      ) : (
        <CustomersTable
          rows={list.items}
          isLoading={list.isLoading}
          emptyMessage={search !== '' ? t('customers.emptyFiltered') : t('customers.empty')}
          money={money}
          sort={{ search, sort: sort.key, direction: sort.direction }}
          onSort={onSort}
        />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
    </div>
  );
};

export default CustomersListPage;
