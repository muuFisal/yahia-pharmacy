import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { FormSection } from '@/components/shared/FormPageShell';
import { useFormPage } from '@/hooks/useFormPage';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { describeAuthError } from '@/features/dashboard/auth/lib/describeAuthError';
import AuthAlert from '@/features/dashboard/auth/components/AuthAlert';
import PasswordFields from '@/features/dashboard/auth/components/PasswordFields';

interface Props {
  /** Called after a successful change so the parent can remount (and so clear) the form. */
  onChanged: () => void;
}

export const ChangePasswordForm: React.FC<Props> = ({ onChanged }) => {
  const { t } = useTranslation(['dashboard', 'auth']);
  const { values, setValue, submit, submitError, isSubmitting } = useFormPage({
    initial: { current_password: '', password: '', password_confirmation: '' },
    warnOnLeave: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(async (v) => {
      // The service stores the re-issued access token in memory (other sessions are revoked server-side).
      await DashboardAuthService.changePassword(v);
      onChanged();
    }, t('dashboard:profile.password.changed'));
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FormSection title={t('dashboard:profile.password.title')} description={t('dashboard:profile.password.description')}>
        <AuthAlert
          message={describeAuthError(t, submitError, ['current_password', 'password', 'password_confirmation'])}
        />
        <Input
          label={t('dashboard:profile.password.current')}
          type="password"
          autoComplete="current-password"
          value={values.current_password}
          onChange={(e) => setValue('current_password', e.target.value)}
          error={submitError?.getFieldError('current_password')}
        />
        <PasswordFields
          password={values.password}
          confirmation={values.password_confirmation}
          onPasswordChange={(v) => setValue('password', v)}
          onConfirmationChange={(v) => setValue('password_confirmation', v)}
          error={submitError}
          passwordLabel={t('dashboard:profile.password.new')}
          confirmationLabel={t('dashboard:profile.password.confirm')}
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('dashboard:profile.password.submitting') : t('dashboard:profile.password.submit')}
          </Button>
        </div>
      </FormSection>
    </form>
  );
};

export default ChangePasswordForm;
