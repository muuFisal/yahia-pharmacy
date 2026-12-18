import React from 'react';
import { useTranslation } from 'react-i18next';
import { RowActionButton } from '@/components/shared/RowActionButton';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Role } from '../api/roles.types';

export interface RoleAbilities {
  /** Edit screen needs update AND view (the form loads the record). */
  edit: boolean;
  delete: boolean;
  restore: boolean;
  forceDelete: boolean;
}

interface Props {
  role: Role;
  abilities: RoleAbilities;
  onAction: (action: RowAction, role: Role) => void;
}

export const RoleRowActions: React.FC<Props> = ({ role, abilities, onAction }) => {
  const { t } = useTranslation('dashboard');

  // System and super-admin roles are immutable: the backend refuses every change.
  if (role.is_system || role.is_super_admin) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
        <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
        {t('rolesPage.system')}
      </span>
    );
  }

  if (role.deleted_at !== null) {
    return (
      <div className="flex items-center justify-end gap-1">
        {abilities.restore && (
          <RowActionButton icon="restore_from_trash" label={t('rowActions.restore')} onClick={() => onAction('restore', role)} />
        )}
        {abilities.forceDelete && (
          <RowActionButton icon="delete_forever" tone="danger" label={t('rowActions.forceDelete')} onClick={() => onAction('force', role)} />
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {abilities.edit && <RowActionButton icon="edit" label={t('rowActions.edit')} to={`/admin/dashboard/roles/${role.id}/edit`} />}
      {abilities.delete && (
        <RowActionButton icon="delete" tone="danger" label={t('rowActions.delete')} onClick={() => onAction('delete', role)} />
      )}
    </div>
  );
};

export default RoleRowActions;
