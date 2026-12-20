import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Switch } from '@/components/ui/Switch/Switch';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Faq } from '../api/faqs.types';
import { ReorderButtons } from '@/features/dashboard/components/ReorderButtons';
import { RowActions, type RowAbilities } from '@/features/dashboard/components/RowActions';

interface Props {
  rows: Faq[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: RowAbilities;
  /** Allow flipping `is_active` inline (needs update permission, Active tab). */
  canToggle: boolean;
  /** Rows whose active flag is being saved (their switch is disabled). */
  togglingIds: ReadonlySet<number>;
  onToggle: (faq: Faq, active: boolean) => void;
  onAction: (action: RowAction, faq: Faq) => void;
  /** Present only when the list is a single fully loaded category on the Active tab. */
  reorder?: { saving: boolean; move: (index: number, offset: -1 | 1) => void };
}

export const FaqsTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, canToggle, togglingIds, onToggle, onAction, reorder }) => {
  const { t } = useTranslation('dashboard');
  const keys = [...(reorder ? ['order'] : []), 'question', 'category', 'active', 'actions'];
  const columns = keys.map((c) => t(`content.faqs.columns.${c}`));

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((faq, index) => (
            <TableRow key={faq.id}>
              {reorder && (
                <TableCell>
                  <ReorderButtons index={index} count={rows.length} disabled={reorder.saving} onMove={reorder.move} />
                </TableCell>
              )}
              <TableCell><span className="font-semibold">{faq.question}</span></TableCell>
              <TableCell>
                {faq.category_name ?? <span className="text-on-surface-variant">{t('content.faqs.uncategorized')}</span>}
              </TableCell>
              <TableCell>
                {faq.deleted_at === null && canToggle ? (
                  <Switch standalone checked={faq.is_active} disabled={togglingIds.has(faq.id)} ariaLabel={`${t('content.faqs.columns.active')}: ${faq.question}`} onChange={(v) => onToggle(faq, v)} />
                ) : (
                  <Badge variant={faq.is_active ? 'primary' : 'surface'}>{t(faq.is_active ? 'content.faqs.active' : 'content.faqs.inactive')}</Badge>
                )}
              </TableCell>
              <TableCell>
                <RowActions row={faq} trashed={faq.deleted_at !== null} editPath={`/admin/dashboard/content/faqs/${faq.id}/edit`} abilities={abilities} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default FaqsTable;
