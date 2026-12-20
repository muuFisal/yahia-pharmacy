import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Input } from '@/components/ui/Input/Input';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Select } from '@/components/ui/Select/Select';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { faqCategoriesApi, faqsApi, isTruncated, UNCATEGORIZED } from '../api/faqs.api';
import type { Faq, FaqCategory, FaqListParams } from '../api/faqs.types';
import { FaqsTable } from '../components/FaqsTable';
import { useReorder } from '@/features/dashboard/components/useReorder';
import { faqWithActive } from '../lib/faqForm';
import { useToast } from '@/hooks/useToast';
import { toApiError } from '@/lib/api/errors';

const PER_PAGE = 15;

export const FaqsPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [searchText, setSearchText] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<FaqCategory[]>([]);
  const search = useDebounce(searchText.trim());
  const canUpdate = hasPermission(PERMISSIONS.CONTENT.FAQS_UPDATE);

  useEffect(() => {
    if (!hasPermission(PERMISSIONS.CONTENT.FAQ_CATEGORIES_LIST)) return;
    let alive = true;
    faqCategoriesApi.list({ status: 'active', page: 1, per_page: 100 }).then((r) => alive && setCategories(r.items)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [hasPermission]);

  const query = useMemo(() => ({ search, category }), [search, category]);
  const list = useRecordList<Faq, typeof query>(({ search: s, category: c, status, page }) => {
    const params: FaqListParams = { status, page, per_page: PER_PAGE };
    if (s) params.search = s;
    if (c) params.category = c;
    return faqsApi.list(params);
  }, query);

  const mutations = useRowMutations<Faq>({
    run: (action: RowAction, faq) => {
      if (action === 'delete') return faqsApi.remove(faq.id);
      if (action === 'force') return faqsApi.forceDelete(faq.id);
      return faqsApi.restore(faq.id);
    },
    messages: { delete: t('content.faqs.toast.deleted'), force: t('content.faqs.toast.forceDeleted'), restore: t('content.faqs.toast.restored') },
    onDone: list.reload,
  });

  // Reordering is only meaningful on one fully loaded category (or the uncategorized group) with nothing filtered out.
  const truncated = category !== '' && isTruncated(list.pagination);
  const reorderable =
    canUpdate && category !== '' && list.status === 'active' && !searchText.trim() && !search && !list.isLoading && !list.error && !truncated;
  const reorder = useReorder(list.items, { save: faqsApi.reorder, failedMessage: t('content.reorder.failed') });

  const [toggling, setToggling] = useState<ReadonlySet<number>>(new Set());
  const markToggling = (id: number, on: boolean) =>
    setToggling((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggle = (faq: Faq, active: boolean) => {
    if (toggling.has(faq.id)) return;
    markToggling(faq.id, true);
    faqsApi
      .update(faq.id, faqWithActive(faq, active))
      .then(list.reload, (e: unknown) => showToast(toApiError(e).message, 'error'))
      .finally(() => markToggling(faq.id, false));
  };

  const abilities = {
    edit: canUpdate && hasPermission(PERMISSIONS.CONTENT.FAQS_VIEW),
    delete: hasPermission(PERMISSIONS.CONTENT.FAQS_DELETE),
    restore: hasPermission(PERMISSIONS.CONTENT.FAQS_RESTORE),
    forceDelete: hasPermission(PERMISSIONS.CONTENT.FAQS_FORCE_DELETE),
  };
  const hasFilters = Boolean(search || category);
  const emptyMessage = list.status === 'trashed' ? t('content.faqs.emptyTrash') : hasFilters ? t('content.faqs.emptyFiltered') : t('content.faqs.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';
  const categoryOptions = [
    { value: '', label: t('content.faqs.allCategories') },
    { value: UNCATEGORIZED, label: t('content.faqs.uncategorized') },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="quiz"
        title={t('content.faqs.title')}
        subtitle={t('content.faqs.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.CONTENT.FAQS_CREATE) && (
              <Link to="/admin/dashboard/content/faqs/new"><Button type="button">{t('content.faqs.new')}</Button></Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Input type="search" aria-label={t('content.faqs.searchLabel')} placeholder={t('content.faqs.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <Select name="category" aria-label={t('content.faqs.filterCategory')} value={category} onChange={(e) => setCategory(e.target.value)} options={categoryOptions} />
      </div>
      {reorderable && <p className="text-xs text-on-surface-variant">{t('content.faqs.reorderHint')}</p>}
      {truncated && <p role="status" className="text-xs text-error">{t('content.faqs.reorderTruncated')}</p>}
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('content.faqs.forbidden')} failedMessage={t('content.faqs.loadFailed')} onRetry={list.reload} />
      ) : (
        <FaqsTable
          rows={reorderable ? reorder.rows : list.items}
          isLoading={list.isLoading}
          emptyMessage={emptyMessage}
          abilities={abilities}
          canToggle={canUpdate && list.status === 'active'}
          togglingIds={toggling}
          onToggle={toggle}
          onAction={mutations.request}
          reorder={reorderable ? { saving: reorder.isSaving, move: reorder.move } : undefined}
        />
      )}
      {/* A whole (reorderable) category is one page; a truncated one is paged like the unfiltered list. */}
      {(!category || truncated) && <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />}
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('content.faqs.confirm.forceTitle') : t('content.faqs.confirm.deleteTitle')}
        message={t(isForce ? 'content.faqs.confirm.forceMessage' : 'content.faqs.confirm.deleteMessage', { name: confirming?.row.question ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default FaqsPage;
