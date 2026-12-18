import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { useFormPage } from '@/hooks/useFormPage';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import AuthShell from '../components/AuthShell';
import AuthAlert from '../components/AuthAlert';
import PasswordFields from '../components/PasswordFields';
import { describeAuthError } from '../lib/describeAuthError';

const SHOWN_FIELDS = ['email', 'code', 'password', 'password_confirmation'] as const;

/** Staff invitation: e-mail (from the link) + emailed code + new password, then signed in. */
export const AcceptInvitationPage: React.FC = () => {
  const { t } = useTranslation(['auth', 'common']);
  const [params] = useSearchParams();
  const { values, setValue, submit, submitError, isSubmitting } = useFormPage({
    initial: { email: params.get('email') ?? '', code: '', password: '', password_confirmation: '' },
    warnOnLeave: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(
      (v) => DashboardAuthService.acceptInvitation({ ...v, email: v.email.trim(), code: v.code.trim() }),
      t('auth:invite.success'),
      '/admin/dashboard',
    );
  };

  return (
    <AuthShell title={t('invite.title')} subtitle={t('invite.subtitle')}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <AuthAlert message={describeAuthError(t, submitError, SHOWN_FIELDS)} />
        <Input
          label={t('invite.email')}
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(e) => setValue('email', e.target.value)}
          error={submitError?.getFieldError('email')}
        />
        <Input
          label={t('invite.code')}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          dir="ltr"
          value={values.code}
          onChange={(e) => setValue('code', e.target.value.replace(/\D/g, ''))}
          error={submitError?.getFieldError('code')}
        />
        <PasswordFields
          password={values.password}
          confirmation={values.password_confirmation}
          onPasswordChange={(v) => setValue('password', v)}
          onConfirmationChange={(v) => setValue('password_confirmation', v)}
          error={submitError}
          passwordLabel={t('invite.password')}
          confirmationLabel={t('invite.confirmPassword')}
        />
        <Button type="submit" disabled={isSubmitting} className="w-full shadow-lg shadow-primary/20">
          {isSubmitting ? t('common:loading') : t('invite.submit')}
        </Button>
      </form>
      <div className="mt-6 text-center">
        <Link to="/admin/login" className="text-sm font-semibold text-primary">
          {t('forgot.backToLogin')}
        </Link>
      </div>
    </AuthShell>
  );
};

export default AcceptInvitationPage;
