import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { OrderListItem } from '../api/orders.types';
import { useOrderDateFormat } from '../lib/formatOrderDate';
import { OrderStatusBadge } from './OrderStatusBadge';

interface Props {
  rows: OrderListItem[];
  isLoading: boolean;
  emptyMessage: string;
  money: (amount: string) => string;
  /** On a customer's own page every row is that customer: drop the customer and phone columns. */
  hideCustomer?: boolean;
}

const COLUMNS = ['number', 'customer', 'phone', 'items', 'total', 'status', 'date', 'source'] as const;
const CUSTOMER_COLUMNS: readonly string[] = ['customer', 'phone'];

export const OrdersTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, money, hideCustomer = false }) => {
  const { t, i18n } = useTranslation('dashboard');
  const formatOrderDate = useOrderDateFormat();
  const columns = COLUMNS.filter((c) => !hideCustomer || !CUSTOMER_COLUMNS.includes(c)).map((c) => t(`orders.columns.${c}`));

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <Link to={`/admin/dashboard/orders/${order.id}`} dir="ltr" className="font-semibold text-primary hover:underline">{order.number}</Link>
              </TableCell>
              {!hideCustomer && (
                <>
                  <TableCell><span className="font-semibold">{order.customer_name}</span></TableCell>
                  <TableCell><span dir="ltr" className="text-on-surface-variant">{order.customer_phone}</span></TableCell>
                </>
              )}
              <TableCell>{order.items_count}</TableCell>
              <TableCell><span dir="auto" className="font-semibold">{money(order.total)}</span></TableCell>
              <TableCell><OrderStatusBadge status={order.status.value} /></TableCell>
              <TableCell><span className="whitespace-nowrap text-on-surface-variant">{formatOrderDate(order.created_at, i18n.language)}</span></TableCell>
              <TableCell>{t(`orders.sources.${order.source}`)}</TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default OrdersTable;
