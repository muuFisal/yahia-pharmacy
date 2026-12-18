import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Input } from '@/components/ui/Input/Input';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { Select } from '@/components/ui/Select/Select';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { pagesApi } from '../api/pages.api';
import type { ContentPage, PageListParams } from '../api/pages.types';
import { PagesTable } from '../components/PagesTable';

const PER_PAGE = 15;

export const PagesListPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const [searchText, setSearchText] = useState('');
  const [published, setPublished] = useState('');
  const search = useDebounce(searchText.trim());

  const query = useMemo(() => ({ search, published }), [search, published]);
  const list = useRecordList<ContentPage, typeof query>(({ search: s, published: p, status, page }) => {
    const params: PageListParams = { status, page, per_page: PER_PAGE };
    if (s) params.search = s;
    if (p) params.is_published = p === '1';
    return pagesApi.list(params);
  }, query);

  const mutations = useRowMutations<ContentPage>({
    run: (action: RowAction, page) => {
      if (action === 'delete') return pagesApi.remove(page.id);
      if (action === 'force') return pagesApi.forceDelete(page.id);
      return pagesApi.restore(page.id);
    },
    messages: {
      delete: t('content.pages.toast.deleted'),
      force: t('content.pages.toast.forceDeleted'),
      restore: t('content.pages.toast.restored'),
    },
    onDone: list.reload,
  });

  const abilities = {
    edit: hasPermission(PERMISSIONS.CONTENT.PAGES_UPDATE) && hasPermission(PERMISSIONS.CONTENT.PAGES_VIEW),
    delete: hasPermission(PERMISSIONS.CONTENT.PAGES_DELETE),
    restore: hasPermission(PERMISSIONS.CONTENT.PAGES_RESTORE),
    forceDelete: hasPermission(PERMISSIONS.CONTENT.PAGES_FORCE_DELETE),
  };
  const hasFilters = Boolean(search || published);
  const emptyMessage = list.status === 'trashed' ? t('content.pages.emptyTrash') : hasFilters ? t('content.pages.emptyFiltered') : t('content.pages.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="description"
        title={t('content.pages.title')}
        subtitle={t('content.pages.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>{t('rowActions.refresh')}</Button>
            {hasPermission(PERMISSIONS.CONTENT.PAGES_CREATE) && (
              <Link to="/admin/dashboard/content/pages/new"><Button type="button">{t('content.pages.new')}</Button></Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Input type="search" aria-label={t('content.pages.searchLabel')} placeholder={t('content.pages.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <Select
          name="is_published"
          aria-label={t('content.pages.filterPublished')}
          value={published}
          onChange={(e) => setPublished(e.target.value)}
          options={[
            { value: '', label: t('content.pages.allStates') },
            { value: '1', label: t('content.pages.published') },
            { value: '0', label: t('content.pages.draft') },
          ]}
        />
      </div>
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('content.pages.forbidden')} failedMessage={t('content.pages.loadFailed')} onRetry={list.reload} />
      ) : (
        <PagesTable rows={list.items} isLoading={list.isLoading} emptyMessage={emptyMessage} abilities={abilities} onAction={mutations.request} />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('content.pages.confirm.forceTitle') : t('content.pages.confirm.deleteTitle')}
        message={t(isForce ? 'content.pages.confirm.forceMessage' : 'content.pages.confirm.deleteMessage', { name: confirming?.row.title ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default PagesListPage;
