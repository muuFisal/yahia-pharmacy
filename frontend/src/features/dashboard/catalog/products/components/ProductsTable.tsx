import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAbilities } from '@/features/dashboard/components/RowActions';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Product } from '../api/products.types';
import { ProductRowActions } from './ProductRowActions';

interface Props {
  rows: Product[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: RowAbilities;
  onAction: (action: RowAction, product: Product) => void;
  money: (amount: string) => string;
}

const COLUMNS = ['image', 'name', 'sku', 'category', 'price', 'stock', 'active', 'actions'] as const;

export const ProductsTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, onAction, money }) => {
  const { t } = useTranslation('dashboard');
  const columns = COLUMNS.map((c) => t(`catalog.products.columns.${c}`));

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((product) => (
            <TableRow key={product.id}>
              <TableCell>
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-low">
                  {product.image_url ? (
                    <img src={product.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">image</span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-semibold">{product.name}</span>
                  {product.brand && <span className="text-xs text-on-surface-variant">{product.brand}</span>}
                </div>
              </TableCell>
              <TableCell><span dir="ltr" className="text-on-surface-variant">{product.sku}</span></TableCell>
              <TableCell>{product.category?.name ?? '-'}</TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-0.5" dir="auto">
                  <span className="font-semibold">{money(product.price)}</span>
                  {product.is_offer && product.compare_at_price && (
                    <span className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                      <s>{money(product.compare_at_price)}</s>
                      {product.discount_percent !== null && <Badge variant="error">{`-${product.discount_percent}%`}</Badge>}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={product.in_stock ? 'primary' : 'error'}>
                  {t(product.in_stock ? 'catalog.products.inStock' : 'catalog.products.outOfStock')}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={product.is_active ? 'primary' : 'surface'}>
                  {t(product.is_active ? 'catalog.products.active' : 'catalog.products.inactive')}
                </Badge>
              </TableCell>
              <TableCell>
                <ProductRowActions product={product} abilities={abilities} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default ProductsTable;
