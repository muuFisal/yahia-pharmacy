import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { useFormPage } from '@/hooks/useFormPage';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { describeAuthError } from '../lib/describeAuthError';
import AuthAlert from './AuthAlert';
import PasswordFields from './PasswordFields';

interface Props {
  email: string;
  resetToken: string;
}

export const ForgotResetStep: React.FC<Props> = ({ email, resetToken }) => {
  const { t } = useTranslation(['auth', 'common']);
  const { values, setValue, submit, submitError, isSubmitting } = useFormPage({
    initial: { password: '', password_confirmation: '' },
    warnOnLeave: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(
      (v) => DashboardAuthService.resetPassword({ email, reset_token: resetToken, ...v }),
      t('auth:forgot.resetDone'),
      '/admin/login',
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <p className="text-sm text-on-surface-variant text-center">{t('auth:forgot.resetSubtitle', { email })}</p>
      <AuthAlert message={describeAuthError(t, submitError, ['password', 'password_confirmation'])} />
      <PasswordFields
        password={values.password}
        confirmation={values.password_confirmation}
        onPasswordChange={(v) => setValue('password', v)}
        onConfirmationChange={(v) => setValue('password_confirmation', v)}
        error={submitError}
        passwordLabel={t('auth:forgot.newPassword')}
        confirmationLabel={t('auth:forgot.confirmPassword')}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full shadow-lg shadow-primary/20">
        {isSubmitting ? t('common:loading') : t('auth:forgot.resetSubmit')}
      </Button>
    </form>
  );
};

export default ForgotResetStep;
