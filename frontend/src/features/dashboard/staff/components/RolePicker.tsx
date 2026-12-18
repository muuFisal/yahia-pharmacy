import React from 'react';
import { useTranslation } from 'react-i18next';
import type { Role } from '@/features/dashboard/roles/api/roles.types';

interface Props {
  /** null: the viewer cannot list roles. */
  roles: Role[] | null;
  isLoading: boolean;
  selected: number[];
  onChange: (ids: number[]) => void;
  error?: string;
}

/** Multi-select of roles as a checkbox list (a role set is small; checkboxes beat a custom dropdown for a11y). */
export const RolePicker: React.FC<Props> = ({ roles, isLoading, selected, onChange, error }) => {
  const { t } = useTranslation('dashboard');
  const legendId = React.useId();
  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <fieldset aria-labelledby={legendId} className="flex flex-col gap-2" aria-disabled={roles === null}>
      <legend id={legendId} className="font-label-md text-label-md text-on-surface-variant">
        {t('staff.form.roles')}
      </legend>
      {roles === null && !isLoading && (
        <p className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm text-on-surface-variant">
          {t('staff.form.rolesNoAccess')}
        </p>
      )}
      {roles !== null && roles.length === 0 && (
        <p className="text-sm text-on-surface-variant">{t('staff.form.rolesEmpty')}</p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(roles ?? []).map((role) => (
          <label
            key={role.id}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-outline-variant/30 p-3 transition-colors hover:bg-surface-container-low"
          >
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-primary"
              checked={selected.includes(role.id)}
              onChange={() => toggle(role.id)}
            />
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-on-surface">{role.display_name ?? role.name}</span>
              {role.description && <span className="text-xs text-on-surface-variant">{role.description}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </fieldset>
  );
};

export default RolePicker;
