import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { StatusTabSwitcher } from '@/components/ui/StatusTabSwitcher/StatusTabSwitcher';
import { ListFeedback } from '@/components/shared/ListFeedback';
import { PERMISSIONS } from '@/config/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { usePermissions } from '@/hooks/usePermissions';
import { useRecordList } from '@/hooks/useRecordList';
import { useRowMutations, type RowAction } from '@/hooks/useRowMutations';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import { useRoleOptions } from '@/features/dashboard/roles/hooks/useRoleOptions';
import { staffApi } from '../api/staff.api';
import type { StaffListParams, StaffMember } from '../api/staff.types';
import { StaffFilters, type StaffFilterState } from '../components/StaffFilters';
import { StaffTable } from '../components/StaffTable';

const PER_PAGE = 15;

export const StaffPage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const { adminProfile } = useDashboard();
  const [filters, setFilters] = useState<StaffFilterState>({ search: '', roleId: '', active: '' });
  const search = useDebounce(filters.search.trim());
  const { roles } = useRoleOptions(hasPermission(PERMISSIONS.ROLES.LIST));

  const query = useMemo(() => ({ search, roleId: filters.roleId, active: filters.active }), [search, filters.roleId, filters.active]);
  const list = useRecordList<StaffMember, typeof query>(
    ({ search: s, roleId, active, status, page }) => {
      const params: StaffListParams = { status, page, per_page: PER_PAGE };
      if (s) params.search = s;
      if (roleId) params.role_id = Number(roleId);
      if (active) params.is_active = active === '1';
      return staffApi.list(params);
    },
    query,
  );

  const mutations = useRowMutations<StaffMember>({
    run: (action: RowAction, member) => {
      if (action === 'delete') return staffApi.remove(member.id);
      if (action === 'force') return staffApi.forceDelete(member.id);
      if (action === 'restore') return staffApi.restore(member.id);
      return staffApi.resendInvitation(member.id);
    },
    messages: {
      delete: t('staff.toast.deleted'),
      force: t('staff.toast.forceDeleted'),
      restore: t('staff.toast.restored'),
      resend: t('staff.toast.invitationSent'),
    },
    onDone: list.reload,
  });

  const abilities = {
    update: hasPermission(PERMISSIONS.STAFF.UPDATE),
    edit: hasPermission(PERMISSIONS.STAFF.UPDATE) && hasPermission(PERMISSIONS.STAFF.VIEW),
    delete: hasPermission(PERMISSIONS.STAFF.DELETE),
    restore: hasPermission(PERMISSIONS.STAFF.RESTORE),
    forceDelete: hasPermission(PERMISSIONS.STAFF.FORCE_DELETE),
  };
  const hasFilters = Boolean(search || filters.roleId || filters.active);
  const emptyMessage = list.status === 'trashed' ? t('staff.emptyTrash') : hasFilters ? t('staff.emptyFiltered') : t('staff.empty');
  const confirming = mutations.pending;
  const isForce = confirming?.action === 'force';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon="badge"
        title={t('staff.title')}
        subtitle={t('staff.subtitle')}
        actions={
          <>
            <Button type="button" variant="outline" onClick={list.reload} disabled={list.isLoading}>
              {t('rowActions.refresh')}
            </Button>
            {hasPermission(PERMISSIONS.STAFF.CREATE) && (
              <Link to="/admin/dashboard/staff/new">
                <Button type="button">{t('staff.new')}</Button>
              </Link>
            )}
          </>
        }
      />
      <StatusTabSwitcher value={list.status} onChange={list.setStatus} />
      <StaffFilters value={filters} onChange={setFilters} roles={roles} />
      {list.error ? (
        <ListFeedback error={list.error} forbiddenMessage={t('staff.forbidden')} failedMessage={t('staff.loadFailed')} onRetry={list.reload} />
      ) : (
        <StaffTable
          rows={list.items}
          isLoading={list.isLoading}
          emptyMessage={emptyMessage}
          abilities={abilities}
          viewerIsSuper={adminProfile.is_super_admin}
          viewerId={adminProfile.id}
          onAction={mutations.request}
        />
      )}
      <Pagination currentPage={list.pagination.current_page} totalPages={list.pagination.last_page} onPageChange={list.setPage} />
      <ConfirmModal
        isOpen={confirming !== null}
        onClose={mutations.cancel}
        onConfirm={mutations.confirm}
        isLoading={mutations.isBusy}
        title={isForce ? t('staff.confirm.forceTitle') : t('staff.confirm.deleteTitle')}
        message={t(isForce ? 'staff.confirm.forceMessage' : 'staff.confirm.deleteMessage', { name: confirming?.row.name ?? '' })}
        confirmText={isForce ? t('rowActions.forceDelete') : t('rowActions.delete')}
      />
    </div>
  );
};

export default StaffPage;
