import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Input } from '@/components/ui/Input/Input';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { useFormPage } from '@/hooks/useFormPage';
import { usePermissions } from '@/hooks/usePermissions';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import { rolesApi } from '../api/roles.api';
import type { Role, RolePayload, TranslationMap } from '../api/roles.types';
import { PermissionMatrix } from '../components/PermissionMatrix';
import { usePermissionGroups } from '../hooks/usePermissionGroups';

const LIST_PATH = '/admin/dashboard/roles';

interface FormValues {
  display_name: TranslationMap;
  description: TranslationMap;
  permission_names: string[];
  read_only: boolean;
}

const EMPTY: FormValues = { display_name: {}, description: {}, permission_names: [], read_only: false };

const toValues = (r: Role): FormValues => ({
  display_name: r.translations.display_name,
  description: r.translations.description,
  permission_names: r.permission_names,
  read_only: r.is_system || r.is_super_admin,
});

export const RoleFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const roleId = id ? Number(id) : null;
  const { locales } = useActiveLocales();
  const matrix = usePermissionGroups();
  const { adminProfile, refreshPermissions } = useDashboard();
  const { userPermissions } = usePermissions();
  // canGrant reads the viewer's permissions from the layout, loaded when the dashboard opened: refresh them
  // once here so a grant changed meanwhile (by another admin) is reflected before the matrix is used.
  useEffect(() => {
    refreshPermissions().catch(() => undefined);
  }, [refreshPermissions]);
  const [missingPermissions, setMissingPermissions] = useState(false);
  // Only a super admin may grant what they do not hold themselves (the backend answers 403 otherwise).
  const canGrant = (name: string) => adminProfile.is_super_admin || userPermissions.includes(name);
  const form = useFormPage<FormValues>({
    initial: EMPTY,
    load: roleId === null ? undefined : () => rolesApi.get(roleId).then(toValues),
  });
  const { values, setValue, submitError } = form;
  // The backend refuses (403) any save whose permission set includes one the viewer does not hold, even an
  // unchanged one: say so up front and keep Save off instead of letting the admin fill the form for nothing.
  const lockedCount = values.read_only ? 0 : values.permission_names.filter((name) => !canGrant(name)).length;

  const setTranslation = (field: 'display_name' | 'description', code: string, text: string) =>
    setValue(field, { ...values[field], [code]: text });

  const onSubmit = () => {
    if (values.permission_names.length === 0) {
      setMissingPermissions(true);
      return;
    }
    setMissingPermissions(false);
    // Always the full locale map: every active language, even when left empty.
    const complete = (map: TranslationMap): TranslationMap =>
      Object.fromEntries(locales.map((l) => [l.code, (map[l.code] ?? '').trim()]));
    const payload: RolePayload = {
      display_name: complete(values.display_name),
      description: complete(values.description),
      permission_names: values.permission_names,
    };
    const run = () => (roleId === null ? rolesApi.create(payload) : rolesApi.update(roleId, payload));
    void form.submit(run, t(roleId === null ? 'dashboard:rolesPage.toast.created' : 'dashboard:rolesPage.toast.updated'), LIST_PATH);
  };

  const fieldError = (field: string, code: string) =>
    submitError?.getFieldError(`${field}.${code}`) ?? submitError?.getFieldError(field);

  const loadMessage = form.loadError
    ? form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')
    : null;
  const permissionsError =
    (missingPermissions && values.permission_names.length === 0 ? t('dashboard:rolesPage.form.permissionsRequired') : undefined) ??
    submitError?.getFieldError('permission_names') ??
    submitError?.getFieldError('permission_names.0');

  return (
    <FormPageShell
      title={t(roleId === null ? 'dashboard:rolesPage.form.createTitle' : 'dashboard:rolesPage.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      submitDisabled={values.read_only || lockedCount > 0}
      error={loadMessage ?? describeFormError(t, submitError, ['display_name', 'description', 'permission_names'])}
    >
      <FormSection title={t('dashboard:rolesPage.form.details')} description={t('dashboard:rolesPage.form.detailsDescription')}>
        {values.read_only && (
          <p role="status" className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm text-on-surface-variant">
            {t('dashboard:rolesPage.form.readOnly')}
          </p>
        )}
        {lockedCount > 0 && (
          <p role="status" className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm text-on-surface-variant">
            {t('dashboard:rolesPage.form.lockedPermissions', { count: lockedCount })}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {locales.map((l) => (
            <Input
              key={`name-${l.code}`}
              label={t('dashboard:rolesPage.form.displayName', { language: l.nativeName })}
              dir={l.direction}
              disabled={values.read_only}
              value={values.display_name[l.code] ?? ''}
              onChange={(e) => setTranslation('display_name', l.code, e.target.value)}
              error={fieldError('display_name', l.code)}
            />
          ))}
          {locales.map((l) => (
            <Input
              key={`desc-${l.code}`}
              textarea
              rows={3}
              label={t('dashboard:rolesPage.form.description', { language: l.nativeName })}
              dir={l.direction}
              disabled={values.read_only}
              value={values.description[l.code] ?? ''}
              onChange={(e) => setTranslation('description', l.code, e.target.value)}
              error={fieldError('description', l.code)}
            />
          ))}
        </div>
      </FormSection>
      <FormSection title={t('dashboard:rolesPage.form.permissions')} description={t('dashboard:rolesPage.form.permissionsDescription')}>
        {matrix.error ? (
          <p role="alert" className="text-sm text-error">{t('dashboard:rolesPage.form.permissionsLoadFailed')}</p>
        ) : (
          <PermissionMatrix
            groups={matrix.groups}
            selected={values.permission_names}
            onChange={(names) => setValue('permission_names', names)}
            disabled={values.read_only}
            canGrant={canGrant}
            error={permissionsError}
          />
        )}
      </FormSection>
    </FormPageShell>
  );
};

export default RoleFormPage;
