import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { useFormPage } from '@/hooks/useFormPage';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { describeAuthError } from '../lib/describeAuthError';
import AuthAlert from './AuthAlert';

interface Props {
  onSent: (email: string) => void;
}

export const ForgotEmailStep: React.FC<Props> = ({ onSent }) => {
  const { t } = useTranslation(['auth', 'common']);
  const { values, setValue, submit, submitError, isSubmitting } = useFormPage({ initial: { email: '' }, warnOnLeave: false });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(async (v) => {
      const email = v.email.trim();
      await DashboardAuthService.forgotPassword(email);
      onSent(email);
    }, t('auth:forgot.codeSent'));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <AuthAlert message={describeAuthError(t, submitError, ['email'])} />
      <Input
        label={t('auth:forgot.email')}
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={(e) => setValue('email', e.target.value)}
        error={submitError?.getFieldError('email')}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full shadow-lg shadow-primary/20">
        {isSubmitting ? t('common:loading') : t('auth:forgot.sendCode')}
      </Button>
    </form>
  );
};

export default ForgotEmailStep;
