import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Input } from '@/components/ui/Input/Input';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { rolesApi } from '../api/roles.api';
import type { Role, RoleListParams } from '../api/roles.types';
import { RolesTable } from '../components/RolesTable';

const PER_PAGE = 15;

export const RolesPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const query = useMemo(() => ({ search }), [search]);

  const list = useRecordList<Role, typeof query>(({ search: s, status, page }) => {
    const params: RoleListParams = { status, page, per_page: PER_PAGE };
    if (s) params.search = s;
    return rolesApi.list(params);
  }, query);

  const mutations = useRowMutations<Role>({
    run: (action: RowAction, role) => {
      if (action === 'delete') return rolesApi.remove(role.id);
      if (action === 'force') return rolesApi.forceDelete(role.id);
      return rolesApi.restore(role.id);
    },
    messages: {
      delete: t('rolesPage.toast.deleted'),
      force: t('rolesPage.toast.forceDeleted'),
      restore: t('rolesPage.toast.restored'),
    },
    onDone: list.reload,
  });

  const abilities = {
    edit: hasPermission(PERMISSIONS.ROLES.UPDATE) && hasPermission(PERMISSIONS.ROLES.VIEW),
    delete: hasPermission(PERMISSIONS.ROLES.DELETE),
    restore: hasPermission(PERMISSIONS.ROLES.RESTORE),
    forceDelete: hasPermission(PERMISSIONS.ROLES.FORCE_DELETE),
  };
  const emptyMessage = list.status === 'trashed' ? t('rolesPage.emptyTrash') : search ? t('rolesPage.emptyFiltered') : t('rolesPage.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';
  const roleName = confirming ? (confirming.row.display_name ?? confirming.row.name) : '';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="admin_panel_settings"
        title={t('rolesPage.title')}
        subtitle={t('rolesPage.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>
              {t('rowActions.refresh')}
            </Button>
            {hasPermission(PERMISSIONS.ROLES.CREATE) && (
              <Link to="/admin/dashboard/roles/new">
                <Button type="button">{t('rolesPage.new')}</Button>
              </Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <div className="max-w-md">
        <Input type="search" aria-label={t('rolesPage.searchLabel')} placeholder={t('rolesPage.search')} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
      </div>
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('rolesPage.forbidden')} failedMessage={t('rolesPage.loadFailed')} onRetry={list.reload} />
      ) : (
        <RolesTable rows={list.items} isLoading={list.isLoading} emptyMessage={emptyMessage} abilities={abilities} onAction={mutations.request} />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('rolesPage.confirm.forceTitle') : t('rolesPage.confirm.deleteTitle')}
        message={t(isForce ? 'rolesPage.confirm.forceMessage' : 'rolesPage.confirm.deleteMessage', { name: roleName })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default RolesPage;
