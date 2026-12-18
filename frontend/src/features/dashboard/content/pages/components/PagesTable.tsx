import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAction } from '@/hooks/useRowMutations';
import type { ContentPage } from '../api/pages.types';
import { PageRowActions, type PageAbilities } from './PageRowActions';

interface Props {
  rows: ContentPage[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: PageAbilities;
  onAction: (action: RowAction, page: ContentPage) => void;
}

export const PagesTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, onAction }) => {
  const { t, i18n } = useTranslation('dashboard');
  const columns = ['title', 'slug', 'path', 'published', 'updated', 'actions'].map((c) => t(`content.pages.columns.${c}`));
  const formatDate = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : t('rowActions.dash');

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((page) => (
            <TableRow key={page.id}>
              <TableCell>
                <div className="flex items-center gap-2 font-semibold">
                  {page.title}
                  {page.is_system && (
                    <Badge variant="secondary" className="gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
                      {t('content.pages.system')}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell><span dir="ltr">{page.slug}</span></TableCell>
              <TableCell>
                {/* Same-origin storefront path from the API. */}
                {page.is_published ? (
                  <a href={page.path} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-primary hover:underline">{page.path}</a>
                ) : (
                  <span dir="ltr">{page.path}</span>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={page.is_published ? 'primary' : 'surface'}>
                  {t(page.is_published ? 'content.pages.published' : 'content.pages.draft')}
                </Badge>
              </TableCell>
              <TableCell>{formatDate(page.updated_at)}</TableCell>
              <TableCell><PageRowActions page={page} abilities={abilities} onAction={onAction} /></TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default PagesTable;
