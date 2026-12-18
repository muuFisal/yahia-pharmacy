import React from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FormPageShell, FormSection } from '@/components/shared/FormPageShell';
import { describeFormError } from '@/components/shared/describeFormError';
import { Input } from '@/components/ui/Input/Input';
import { Switch } from '@/components/ui/Switch/Switch';
import { PERMISSIONS } from '@/config/permissions';
import { useFormPage } from '@/hooks/useFormPage';
import { usePermissions } from '@/hooks/usePermissions';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import { useRoleOptions } from '@/features/dashboard/roles/hooks/useRoleOptions';
import { staffApi } from '../api/staff.api';
import type { StaffMember, StaffPayload } from '../api/staff.types';
import { RolePicker } from '../components/RolePicker';

const LIST_PATH = '/admin/dashboard/staff';

interface FormValues {
  name: string;
  email: string;
  phone: string;
  is_active: boolean;
  role_ids: number[];
  /** Mirrors the backend rule: the email is frozen once the invitation was accepted. */
  email_locked: boolean;
}

const EMPTY: FormValues = { name: '', email: '', phone: '', is_active: true, role_ids: [], email_locked: false };

const toValues = (m: StaffMember): FormValues => ({
  name: m.name,
  email: m.email,
  phone: m.phone ?? '',
  is_active: m.is_active,
  role_ids: m.roles.map((r) => r.id),
  email_locked: m.email_locked,
});

const SHOWN_FIELDS = ['name', 'email', 'phone', 'is_active', 'role_ids'];

export const StaffFormPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { id } = useParams();
  const staffId = id ? Number(id) : null;
  const { hasPermission } = usePermissions();
  const { adminProfile } = useDashboard();
  const canListRoles = hasPermission(PERMISSIONS.ROLES.LIST);
  const { roles, isLoading: rolesLoading } = useRoleOptions(canListRoles);
  const form = useFormPage<FormValues>({
    initial: EMPTY,
    load: staffId === null ? undefined : () => staffApi.get(staffId).then(toValues),
  });
  const { values, setValue, submitError } = form;
  // Only a super admin may hand out the super-admin role.
  const assignable = roles?.filter((role) => adminProfile.is_super_admin || !role.is_super_admin) ?? null;

  const onSubmit = () => {
    const payload: StaffPayload = {
      name: values.name.trim(),
      phone: values.phone.trim() === '' ? null : values.phone.trim(),
      is_active: values.is_active,
    };
    if (!values.email_locked) payload.email = values.email.trim();
    // Without staff.roles.list the picker is disabled: leave the assignment untouched on edit.
    if (canListRoles || staffId === null) payload.role_ids = values.role_ids;
    const run = () => (staffId === null ? staffApi.create(payload) : staffApi.update(staffId, payload));
    void form.submit(run, t(staffId === null ? 'dashboard:staff.toast.created' : 'dashboard:staff.toast.updated'), LIST_PATH);
  };

  const loadMessage = form.loadError
    ? form.loadError.status === 403 ? form.loadError.message : t('common:ui.form.loadError')
    : null;

  return (
    <FormPageShell
      title={t(staffId === null ? 'dashboard:staff.form.createTitle' : 'dashboard:staff.form.editTitle')}
      backTo={LIST_PATH}
      onSubmit={onSubmit}
      isSubmitting={form.isSubmitting}
      isLoading={form.isLoading}
      error={loadMessage ?? describeFormError(t, submitError, SHOWN_FIELDS)}
    >
      <FormSection title={t('dashboard:staff.form.details')} description={t('dashboard:staff.form.detailsDescription')}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={t('dashboard:staff.form.name')}
            value={values.name}
            onChange={(e) => setValue('name', e.target.value)}
            error={submitError?.getFieldError('name')}
          />
          <div className="flex flex-col gap-1.5">
            <Input
              label={t('dashboard:staff.form.email')}
              type="email"
              dir="ltr"
              value={values.email}
              disabled={values.email_locked}
              onChange={(e) => setValue('email', e.target.value)}
              error={submitError?.getFieldError('email')}
            />
            {values.email_locked && <p className="text-xs text-on-surface-variant">{t('dashboard:staff.form.emailLocked')}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Input
              label={t('dashboard:staff.form.phone')}
              type="tel"
              dir="ltr"
              value={values.phone}
              onChange={(e) => setValue('phone', e.target.value)}
              error={submitError?.getFieldError('phone')}
            />
            <p className="text-xs text-on-surface-variant">{t('dashboard:staff.form.phoneHint')}</p>
          </div>
          <Switch
            label={t('dashboard:staff.form.active')}
            description={t('dashboard:staff.form.activeDescription')}
            checked={values.is_active}
            onChange={(v) => setValue('is_active', v)}
          />
        </div>
        {staffId === null && <p className="text-xs text-on-surface-variant">{t('dashboard:staff.form.invitationNote')}</p>}
      </FormSection>
      <FormSection title={t('dashboard:staff.form.access')} description={t('dashboard:staff.form.accessDescription')}>
        <RolePicker
          roles={assignable}
          isLoading={rolesLoading}
          selected={values.role_ids}
          onChange={(ids) => setValue('role_ids', ids)}
          error={submitError?.getFieldError('role_ids') ?? submitError?.getFieldError('role_ids.0')}
        />
      </FormSection>
    </FormPageShell>
  );
};

export default StaffFormPage;
