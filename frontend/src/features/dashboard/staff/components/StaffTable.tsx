import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge/Badge';
import { Table, TableCell, TableEmpty, TableHead, TableRow } from '@/components/ui/Table';
import { TableSkeletonRow } from '@/components/shared/ListFeedback';
import type { RowAction } from '@/hooks/useRowMutations';
import type { StaffMember, StaffStatus } from '../api/staff.types';
import { StaffRowActions, type StaffAbilities } from './StaffRowActions';

interface Props {
  rows: StaffMember[];
  isLoading: boolean;
  emptyMessage: string;
  abilities: StaffAbilities;
  viewerIsSuper: boolean;
  viewerId: number;
  onAction: (action: RowAction, member: StaffMember) => void;
}

const STATUS_VARIANT: Record<StaffStatus, 'primary' | 'secondary' | 'surface'> = {
  active: 'primary',
  invited: 'secondary',
  inactive: 'surface',
};

export const StaffTable: React.FC<Props> = ({ rows, isLoading, emptyMessage, abilities, viewerIsSuper, viewerId, onAction }) => {
  const { t, i18n } = useTranslation('dashboard');
  const columns = ['name', 'email', 'roles', 'status', 'lastLogin', 'actions'].map((c) => t(`staff.columns.${c}`));
  const formatDate = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : t('staff.never');

  return (
    <Table>
      <TableHead columns={columns} />
      <tbody>
        {isLoading && <TableSkeletonRow colSpan={columns.length} />}
        {!isLoading && rows.length === 0 && <TableEmpty colSpan={columns.length} message={emptyMessage} />}
        {!isLoading &&
          rows.map((member) => (
            <TableRow key={member.id}>
              <TableCell>
                <div className="flex items-center gap-2 font-semibold">
                  {member.name}
                  {member.is_super_admin && (
                    <Badge variant="secondary" className="gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-icon-md">lock</span>
                      {t('staff.superAdmin')}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell><span dir="ltr">{member.email}</span></TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {member.roles.length === 0
                    ? t('rowActions.dash')
                    : member.roles.map((role) => <Badge key={role.id} variant="surface">{role.display_name}</Badge>)}
                </div>
              </TableCell>
              <TableCell><Badge variant={STATUS_VARIANT[member.status]}>{member.status_label}</Badge></TableCell>
              <TableCell>{formatDate(member.last_login_at)}</TableCell>
              <TableCell>
                <StaffRowActions member={member} abilities={abilities} viewerIsSuper={viewerIsSuper} viewerId={viewerId} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
      </tbody>
    </Table>
  );
};

export default StaffTable;
