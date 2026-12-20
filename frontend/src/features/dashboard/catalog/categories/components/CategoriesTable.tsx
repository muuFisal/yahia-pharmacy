import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import { ReorderButtons } from '@/features/dashboard/components/ReorderButtons';
import type { RowAbilities } from '@/features/dashboard/components/RowActions';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Category } from '../api/categories.types';
import { CategoryRowActions } from './CategoryRowActions';

interface Props {
  rows: Category[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: RowAbilities;
  onAction: (action: RowAction, category: Category) => void;
  reorder?: { saving: boolean; move: (index: number, offset: -1 | 1) => void };
}

export const CategoriesTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, onAction, reorder }) => {
  const { t } = useTranslation('dashboard');
  const keys = [...(reorder ? ['order'] : []), 'image', 'name', 'slug', 'products', 'active', 'actions'];
  const columns = keys.map((c) => t(`catalog.categories.columns.${c}`));

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((category, index) => (
            <TableRow key={category.id}>
              {reorder && (
                <TableCell>
                  <ReorderButtons index={index} count={rows.length} disabled={reorder.saving} onMove={reorder.move} />
                </TableCell>
              )}
              <TableCell>
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-low">
                  {category.image_url ? (
                    <img src={category.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">image</span>
                  )}
                </div>
              </TableCell>
              <TableCell><span className="font-semibold">{category.name}</span></TableCell>
              <TableCell><span dir="ltr" className="text-on-surface-variant">{category.slug}</span></TableCell>
              <TableCell><span dir="ltr">{category.products_count}</span></TableCell>
              <TableCell>
                <Badge variant={category.is_active ? 'primary' : 'surface'}>
                  {t(category.is_active ? 'catalog.categories.active' : 'catalog.categories.inactive')}
                </Badge>
              </TableCell>
              <TableCell>
                <CategoryRowActions category={category} abilities={abilities} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default CategoriesTable;
