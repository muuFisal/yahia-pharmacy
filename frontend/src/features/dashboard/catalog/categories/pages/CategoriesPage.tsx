import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Input } from '@/components/ui/Input/Input';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { useReorder } from '@/features/dashboard/components/useReorder';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { categoriesApi, isTruncated } from '../api/categories.api';
import type { Category } from '../api/categories.types';
import { CategoriesTable } from '../components/CategoriesTable';

export const CategoriesPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const canUpdate = hasPermission(PERMISSIONS.CATALOG.CATEGORIES_UPDATE);

  const query = useMemo(() => ({ search }), [search]);
  const list = useRecordList<Category, typeof query>(
    ({ search: s, status }) => categoriesApi.list({ status, ...(s ? { search: s } : {}) }),
    query,
  );

  // Deleting a category that still has products fails with a 422; the hook shows the server message in a toast.
  const mutations = useRowMutations<Category>({
    run: (action: RowAction, category) => {
      if (action === 'delete') return categoriesApi.remove(category.id);
      if (action === 'force') return categoriesApi.forceDelete(category.id);
      return categoriesApi.restore(category.id);
    },
    messages: { delete: t('catalog.categories.toast.deleted'), force: t('catalog.categories.toast.forceDeleted'), restore: t('catalog.categories.toast.restored') },
    onDone: list.reload,
  });

  const truncated = isTruncated(list.pagination);
  const reorderable = canUpdate && list.status === 'active' && !searchText.trim() && !search && !list.isLoading && !list.error && !truncated;
  const reorder = useReorder(list.items, { save: categoriesApi.reorder, failedMessage: t('content.reorder.failed') });

  const abilities = {
    edit: canUpdate && hasPermission(PERMISSIONS.CATALOG.CATEGORIES_VIEW),
    delete: hasPermission(PERMISSIONS.CATALOG.CATEGORIES_DELETE),
    restore: hasPermission(PERMISSIONS.CATALOG.CATEGORIES_RESTORE),
    forceDelete: hasPermission(PERMISSIONS.CATALOG.CATEGORIES_FORCE_DELETE),
  };
  const emptyMessage = list.status === 'trashed' ? t('catalog.categories.emptyTrash') : search ? t('catalog.categories.emptyFiltered') : t('catalog.categories.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="category"
        title={t('catalog.categories.title')}
        subtitle={t('catalog.categories.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.CATALOG.CATEGORIES_CREATE) && (
              <Link to="/admin/dashboard/catalog/categories/new"><Button type="button">{t('catalog.categories.new')}</Button></Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <Input type="search" aria-label={t('catalog.categories.searchLabel')} placeholder={t('catalog.categories.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
      {reorderable && <p className="text-xs text-on-surface-variant">{t('catalog.categories.reorderHint')}</p>}
      {/* The note explains why reordering is off: only where reordering would otherwise be offered. */}
      {truncated && canUpdate && list.status === 'active' && !search && (
        <p role="status" className="text-xs text-error">{t('catalog.categories.reorderTruncated')}</p>
      )}
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('catalog.categories.forbidden')} failedMessage={t('catalog.categories.loadFailed')} onRetry={list.reload} />
      ) : (
        <CategoriesTable
          rows={reorderable ? reorder.rows : list.items}
          isLoading={list.isLoading}
          emptyMessage={emptyMessage}
          abilities={abilities}
          onAction={mutations.request}
          reorder={reorderable ? { saving: reorder.isSaving, move: reorder.move } : undefined}
        />
      )}
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('catalog.categories.confirm.forceTitle') : t('catalog.categories.confirm.deleteTitle')}
        message={t(isForce ? 'catalog.categories.confirm.forceMessage' : 'catalog.categories.confirm.deleteMessage', { name: confirming?.row.name ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default CategoriesPage;
