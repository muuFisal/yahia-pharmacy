import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Input } from '@/components/ui/Input/Input';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { faqCategoriesApi, isTruncated } from '../api/faqs.api';
import type { FaqCategory } from '../api/faqs.types';
import { FaqCategoriesTable } from '../components/FaqCategoriesTable';
import { useReorder } from '@/features/dashboard/components/useReorder';

export const FaqCategoriesPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const canUpdate = hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_UPDATE);

  const query = useMemo(() => ({ search }), [search]);
  const list = useRecordList<FaqCategory, typeof query>(
    ({ search: s, status, page }) => faqCategoriesApi.list({ status, page, per_page: 100, ...(s ? { search: s } : {}) }),
    query,
  );

  // Deleting a category that still has FAQs fails with a 422; the hook shows the server message in a toast.
  const mutations = useRowMutations<FaqCategory>({
    run: (action: RowAction, category) => {
      if (action === 'delete') return faqCategoriesApi.remove(category.id);
      if (action === 'force') return faqCategoriesApi.forceDelete(category.id);
      return faqCategoriesApi.restore(category.id);
    },
    messages: { delete: t('content.faqCategories.toast.deleted'), force: t('content.faqCategories.toast.forceDeleted'), restore: t('content.faqCategories.toast.restored') },
    onDone: list.reload,
  });

  const truncated = isTruncated(list.pagination);
  const reorderable = canUpdate && list.status === 'active' && !searchText.trim() && !search && !list.isLoading && !list.error && !truncated;
  const reorder = useReorder(list.items, { save: faqCategoriesApi.reorder, failedMessage: t('content.reorder.failed') });

  const abilities = {
    edit: canUpdate && hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_VIEW),
    delete: hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_DELETE),
    restore: hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_RESTORE),
    forceDelete: hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_FORCE_DELETE),
  };
  const emptyMessage = list.status === 'trashed' ? t('content.faqCategories.emptyTrash') : search ? t('content.faqCategories.emptyFiltered') : t('content.faqCategories.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="category"
        title={t('content.faqCategories.title')}
        subtitle={t('content.faqCategories.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_CREATE) && (
              <Link to="/admin/dashboard/content/faq-categories/new"><Button type="button">{t('content.faqCategories.new')}</Button></Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <Input type="search" aria-label={t('content.faqCategories.searchLabel')} placeholder={t('content.faqCategories.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
      {reorderable && <p className="text-xs text-on-surface-variant">{t('content.faqCategories.reorderHint')}</p>}
      {truncated && <p role="status" className="text-xs text-error">{t('content.faqs.reorderTruncated')}</p>}
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('content.faqCategories.forbidden')} failedMessage={t('content.faqCategories.loadFailed')} onRetry={list.reload} />
      ) : (
        <FaqCategoriesTable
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
        title={isForce ? t('content.faqCategories.confirm.forceTitle') : t('content.faqCategories.confirm.deleteTitle')}
        message={t(isForce ? 'content.faqCategories.confirm.forceMessage' : 'content.faqCategories.confirm.deleteMessage', { name: confirming?.row.name ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default FaqCategoriesPage;
