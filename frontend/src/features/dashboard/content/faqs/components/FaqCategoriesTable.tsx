import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAction } from '@/hooks/useRowMutations';
import type { FaqCategory } from '../api/faqs.types';
import { ReorderButtons } from '@/features/dashboard/components/ReorderButtons';
import { RowActions, type RowAbilities } from '@/features/dashboard/components/RowActions';

interface Props {
  rows: FaqCategory[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: RowAbilities;
  onAction: (action: RowAction, category: FaqCategory) => void;
  reorder?: { saving: boolean; move: (index: number, offset: -1 | 1) => void };
}

export const FaqCategoriesTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, onAction, reorder }) => {
  const { t } = useTranslation('dashboard');
  const keys = [...(reorder ? ['order'] : []), 'name', 'faqs', 'active', 'actions'];
  const columns = keys.map((c) => t(`content.faqCategories.columns.${c}`));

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
              <TableCell><span className="font-semibold">{category.name}</span></TableCell>
              <TableCell><span dir="ltr">{category.faqs_count}</span></TableCell>
              <TableCell>
                <Badge variant={category.is_active ? 'primary' : 'surface'}>
                  {t(category.is_active ? 'content.faqs.active' : 'content.faqs.inactive')}
                </Badge>
              </TableCell>
              <TableCell>
                <RowActions
                  row={category}
                  trashed={category.deleted_at !== null}
                  editPath={`/admin/dashboard/content/faq-categories/${category.id}/edit`}
                  abilities={abilities}
                  onAction={onAction}
                />
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default FaqCategoriesTable;
