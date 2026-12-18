import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAction } from '@/hooks/useRowMutations';
import type { Role } from '../api/roles.types';
import { RoleRowActions, type RoleAbilities } from './RoleRowActions';

interface Props {
  rows: Role[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: RoleAbilities;
  onAction: (action: RowAction, role: Role) => void;
}

export const RolesTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, onAction }) => {
  const { t } = useTranslation('dashboard');
  const columns = ['name', 'description', 'permissions', 'staff', 'actions'].map((c) => t(`rolesPage.columns.${c}`));

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((role) => (
            <TableRow key={role.id}>
              <TableCell>
                <div className="flex flex-wrap items-center gap-2 font-semibold">
                  {role.display_name ?? role.name}
                  {role.is_super_admin && (
                    <Badge variant="secondary" className="gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
                      {t('rolesPage.superAdmin')}
                    </Badge>
                  )}
                  {role.is_system && !role.is_super_admin && <Badge variant="surface">{t('rolesPage.system')}</Badge>}
                </div>
              </TableCell>
              <TableCell className="max-w-xs truncate">{role.description ?? t('rolesPage.noDescription')}</TableCell>
              <TableCell>{t('rolesPage.permissionsCount', { count: role.permission_names.length })}</TableCell>
              <TableCell>{role.admins_count}</TableCell>
              <TableCell><RoleRowActions role={role} abilities={abilities} onAction={onAction} /></TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default RolesTable;
