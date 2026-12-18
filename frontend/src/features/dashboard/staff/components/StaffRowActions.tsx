import React from 'react';
import { useTranslation } from 'react-i18next';
import { RowActionButton } from '@/components/shared/RowActionButton';
import type { RowAction } from '@/hooks/useRowMutations';
import type { StaffMember } from '../api/staff.types';

export interface StaffAbilities {
  update: boolean;
  /** Opening the edit screen needs update AND view (the form loads the record). */
  edit: boolean;
  delete: boolean;
  restore: boolean;
  forceDelete: boolean;
}

interface Props {
  member: StaffMember;
  abilities: StaffAbilities;
  /** The signed-in admin is a super admin (may manage other super admins). */
  viewerIsSuper: boolean;
  viewerId: number;
  onAction: (action: RowAction, member: StaffMember) => void;
}

export const StaffRowActions: React.FC<Props> = ({ member, abilities, viewerIsSuper, viewerId, onAction }) => {
  const { t } = useTranslation('dashboard');
  const trashed = member.deleted_at !== null;
  // A super admin account is only manageable by another super admin; nobody removes their own account here.
  const protectedRow = member.is_super_admin && !viewerIsSuper;
  const isSelf = member.id === viewerId;

  if (protectedRow) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
        <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
        {t('rowActions.lockedAccount')}
      </span>
    );
  }

  if (trashed) {
    return (
      <div className="flex items-center justify-end gap-1">
        {abilities.restore && (
          <RowActionButton icon="restore_from_trash" label={t('rowActions.restore')} onClick={() => onAction('restore', member)} />
        )}
        {abilities.forceDelete && !isSelf && (
          <RowActionButton icon="delete_forever" tone="danger" label={t('rowActions.forceDelete')} onClick={() => onAction('force', member)} />
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {abilities.update && member.status === 'invited' && (
        <RowActionButton icon="forward_to_inbox" label={t('staff.actions.resendInvitation')} onClick={() => onAction('resend', member)} />
      )}
      {abilities.edit && (
        <RowActionButton icon="edit" label={t('rowActions.edit')} to={`/admin/dashboard/staff/${member.id}/edit`} />
      )}
      {abilities.delete && !isSelf && (
        <RowActionButton icon="delete" tone="danger" label={t('rowActions.delete')} onClick={() => onAction('delete', member)} />
      )}
    </div>
  );
};

export default StaffRowActions;
