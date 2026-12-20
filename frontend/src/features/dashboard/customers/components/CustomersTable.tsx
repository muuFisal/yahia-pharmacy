import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableCell, TableEmpty, TableHead, TableRow, type TableSort } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import { useOrderDateFormat } from '@/features/dashboard/orders/lib/formatOrderDate';
import { CUSTOMER_SORT_KEYS, type CustomerFilters, type CustomerListItem, type CustomerSortKey } from '../api/customers.types';

interface Props {
  rows: CustomerListItem[];
  isLoading: boolean;
  emptyMessage: string;
  money: (amount: string) => string;
  sort: CustomerFilters;
  onSort: (key: CustomerSortKey) => void;
}

export const CustomersTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, money, sort, onSort }) => {
  const { t, i18n } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  const columns = CUSTOMER_SORT_KEYS.map((key) => t(`customers.columns.${key}`));
  const tableSort: TableSort = {
    keys: [...CUSTOMER_SORT_KEYS],
    active: sort.sort || null,
    direction: sort.direction,
    onSort: (key) => onSort(key as CustomerSortKey),
  };

  return (
    <Table>
      <TableHead columns={columns} sort={tableSort} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((customer) => (
            <TableRow key={customer.id}>
              <TableCell>
                <Link to={`/admin/dashboard/customers/${customer.id}`} className="font-semibold text-primary hover:underline">{customer.name}</Link>
              </TableCell>
              <TableCell><span dir="ltr" className="text-on-surface-variant">{customer.phone}</span></TableCell>
              <TableCell>{customer.orders_count}</TableCell>
              <TableCell>{customer.delivered_count}</TableCell>
              <TableCell><span dir="auto" className="font-semibold">{money(customer.delivered_total)}</span></TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-on-surface-variant">
                  {customer.last_order_at ? formatOrderDate(customer.last_order_at, i18n.language) : '-'}
                </span>
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default CustomersTable;
