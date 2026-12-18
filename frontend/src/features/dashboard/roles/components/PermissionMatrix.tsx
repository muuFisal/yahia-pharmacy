import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card/Card';
import type { PermissionGroup } from '../api/roles.types';

interface Props {
  groups: PermissionGroup[];
  selected: string[];
  onChange: (names: string[]) => void;
  disabled?: boolean;
  /** Names the viewer may not grant are shown disabled (the backend would answer 403). Default: all grantable. */
  canGrant?: (name: string) => boolean;
  error?: string;
}

/** Permissions grouped by module, each group with a "select all" toggle. */
export const PermissionMatrix: React.FC<Props> = ({ groups, selected, onChange, disabled = false, canGrant = () => true, error }) => {
  const { t } = useTranslation('dashboard');
  const chosen = new Set(selected);

  const toggleOne = (name: string) => {
    const next = new Set(chosen);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    onChange([...next]);
  };

  const toggleGroup = (group: PermissionGroup, all: boolean) => {
    const next = new Set(chosen);
    for (const p of group.permissions.filter((x) => canGrant(x.name))) {
      if (all) next.delete(p.name);
      else next.add(p.name);
    }
    onChange([...next]);
  };

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => {
        const count = group.permissions.filter((p) => chosen.has(p.name)).length;
        const grantable = group.permissions.filter((p) => canGrant(p.name));
        const all = grantable.length > 0 && grantable.every((p) => chosen.has(p.name));
        return (
          <Card key={group.group} className="p-4">
            <fieldset disabled={disabled} className="flex flex-col gap-3">
              <legend className="sr-only">{t('rolesPage.matrix.groupLabel', { group: group.group_label })}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-on-surface">{group.group_label}</h3>
                  <span className="text-xs text-on-surface-variant">
                    {t('rolesPage.matrix.selectedOf', { selected: count, total: group.permissions.length })}
                  </span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-primary">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    aria-label={t('rolesPage.matrix.selectAllIn', { group: group.group_label })}
                    checked={all}
                    disabled={grantable.length === 0}
                    onChange={() => toggleGroup(group, all)}
                  />
                  {t('rolesPage.matrix.selectAll')}
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {group.permissions.map((p) => (
                  <label
                    key={p.name}
                    title={canGrant(p.name) ? undefined : t('rolesPage.matrix.notGrantable')}
                    className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-sm text-on-surface hover:bg-surface-container-low"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={chosen.has(p.name)}
                      disabled={!canGrant(p.name)}
                      onChange={() => toggleOne(p.name)}
                    />
                    {p.label ?? p.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </Card>
        );
      })}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </div>
  );
};

export default PermissionMatrix;
