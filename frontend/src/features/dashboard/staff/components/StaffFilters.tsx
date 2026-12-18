import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import type { Role } from '@/features/dashboard/roles/api/roles.types';

export interface StaffFilterState {
  search: string;
  roleId: string;
  active: string;
}

interface Props {
  value: StaffFilterState;
  onChange: (next: StaffFilterState) => void;
  /** Roles for the filter; null when the viewer cannot list roles (the filter is hidden). */
  roles: Role[] | null;
}

export const StaffFilters: React.FC<Props> = ({ value, onChange, roles }) => {
  const { t } = useTranslation('dashboard');
  const set = <K extends keyof StaffFilterState>(key: K, v: StaffFilterState[K]) => onChange({ ...value, [key]: v });

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <Input
        type="search"
        aria-label={t('staff.searchLabel')}
        placeholder={t('staff.search')}
        value={value.search}
        onChange={(e) => set('search', e.target.value)}
      />
      {roles && (
        <Select
          name="role_id"
          aria-label={t('staff.filterRole')}
          value={value.roleId}
          onChange={(e) => set('roleId', e.target.value)}
          options={[
            { value: '', label: t('staff.allRoles') },
            ...roles.map((r) => ({ value: String(r.id), label: r.display_name ?? r.name })),
          ]}
        />
      )}
      <Select
        name="is_active"
        aria-label={t('staff.filterActive')}
        value={value.active}
        onChange={(e) => set('active', e.target.value)}
        options={[
          { value: '', label: t('staff.allStates') },
          { value: '1', label: t('staff.stateActive') },
          { value: '0', label: t('staff.stateInactive') },
        ]}
      />
    </div>
  );
};

export default StaffFilters;
