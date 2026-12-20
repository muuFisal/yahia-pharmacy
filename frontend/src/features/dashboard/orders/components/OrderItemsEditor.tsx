import React from 'react';
import { useTranslation } from 'react-i18next';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { multiplyCents, formatCents, parseCents } from '@/lib/money/cents';
import type { Product } from '@/features/dashboard/catalog/products/api/products.types';
import { addProductLine, removeLine, setLineQuantity, type OrderLine } from '../lib/orderForm';
import { QuantityInput } from './QuantityInput';
import { ProductPicker } from './ProductPicker';

interface Props {
  lines: OrderLine[];
  onChange: (lines: OrderLine[]) => void;
  money: (amount: string) => string;
  readOnly?: boolean;
  error?: string;
  /** Products the server just rejected; flagged without touching the line state. */
  unavailableIds?: readonly number[];
}

const lineTotal = (line: OrderLine): string => formatCents(multiplyCents(parseCents(line.unitPrice) ?? 0, line.quantity));

/** The order lines. Editable: quantities, remove and add through the picker (a duplicate product raises the quantity). */
export const OrderItemsEditor: React.FC<Props> = ({ lines, onChange, money, readOnly = false, error, unavailableIds = [] }) => {
  const { t } = useTranslation('dashboard');
  const columns = [
    t('orders.items.product'),
    t('orders.items.unitPrice'),
    t('orders.items.quantity'),
    t('orders.items.lineTotal'),
    ...(readOnly ? [] : [t('orders.items.actions')]),
  ];

  return (
    <div className="flex flex-col gap-4">
      {!readOnly && <ProductPicker onPick={(product: Product) => onChange(addProductLine(lines, product))} />}
      <Table>
        <TableHead columns={columns} />
        <tbody>
          {lines.length === 0 && <TableEmpty colSpan={columns.length} message={t('orders.items.empty')} />}
          {lines.map((line) => (
            <TableRow key={line.key} data-testid={`order-line-${line.key}`}>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <span className="font-semibold">{line.name}</span>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {line.requiresPrescription && <span className="rounded-full bg-info-accent/10 px-2 py-0.5 text-info dark:text-info">{t('orders.items.prescription')}</span>}
                    {(!line.available || (line.productId !== null && unavailableIds.includes(line.productId))) && <span className="rounded-full bg-warning-accent/10 px-2 py-0.5 text-warning dark:text-warning">{t('orders.items.unavailable')}</span>}
                  </div>
                </div>
              </TableCell>
              <TableCell><span dir="ltr">{money(line.unitPrice)}</span></TableCell>
              <TableCell>
                {readOnly ? (
                  line.quantity
                ) : (
                  <QuantityInput name={line.name} value={line.quantity} onChange={(q) => onChange(setLineQuantity(lines, line.key, q))} />
                )}
              </TableCell>
              <TableCell><span dir="ltr" className="font-semibold">{money(lineTotal(line))}</span></TableCell>
              {!readOnly && (
                <TableCell>
                  <button
                    type="button"
                    aria-label={t('orders.items.remove', { name: line.name })}
                    onClick={() => onChange(removeLine(lines, line.key))}
                    className="rounded-full p-2 text-error hover:bg-error/10"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">delete</span>
                  </button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </tbody>
      </Table>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
};

export default OrderItemsEditor;
