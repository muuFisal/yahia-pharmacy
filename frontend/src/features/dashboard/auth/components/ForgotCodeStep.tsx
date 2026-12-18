import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { useFormPage } from '@/hooks/useFormPage';
import { useToast } from '@/hooks/useToast';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { useCountdown } from '../hooks/useCountdown';
import { describeAuthError } from '../lib/describeAuthError';
import AuthAlert from './AuthAlert';

/** Matches the backend OTP resend cooldown. */
const RESEND_COOLDOWN_SECONDS = 60;

interface Props {
  email: string;
  onVerified: (resetToken: string) => void;
  onChangeEmail: () => void;
}

export const ForgotCodeStep: React.FC<Props> = ({ email, onVerified, onChangeEmail }) => {
  const { t } = useTranslation(['auth', 'common']);
  const { showToast } = useToast();
  const { values, setValue, submit, submitError, isSubmitting } = useFormPage({ initial: { code: '' }, warnOnLeave: false });
  const { remaining, start } = useCountdown(RESEND_COOLDOWN_SECONDS); // the previous step just sent the code
  const [resendError, setResendError] = useState<ApiError | null>(null);
  const [isResending, setIsResending] = useState(false);
  const resendingRef = useRef(false);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(async (v) => {
      onVerified(await DashboardAuthService.forgotVerifyOtp(email, v.code.trim()));
    }, t('auth:forgot.verified'));
  };

  const handleResend = async () => {
    if (resendingRef.current || remaining > 0) return;
    resendingRef.current = true;
    setIsResending(true);
    setResendError(null);
    try {
      await DashboardAuthService.forgotResendOtp(email);
      start(RESEND_COOLDOWN_SECONDS);
      showToast(t('auth:forgot.codeResent'), 'success');
    } catch (e) {
      const error = toApiError(e);
      if (error.status === 429 && error.retryAfter) start(error.retryAfter);
      setResendError(error);
    } finally {
      resendingRef.current = false;
      setIsResending(false);
    }
  };

  return (
    <form onSubmit={handleVerify} noValidate className="space-y-4">
      <p className="text-sm text-on-surface-variant text-center">
        {t('auth:forgot.codeSubtitle', { email })}
      </p>
      <AuthAlert message={describeAuthError(t, submitError, ['code']) ?? describeAuthError(t, resendError)} />
      <Input
        label={t('auth:forgot.code')}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        dir="ltr"
        value={values.code}
        onChange={(e) => setValue('code', e.target.value.replace(/\D/g, ''))}
        error={submitError?.getFieldError('code')}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full shadow-lg shadow-primary/20">
        {isSubmitting ? t('common:loading') : t('auth:forgot.verify')}
      </Button>
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onChangeEmail}>
          {t('auth:forgot.changeEmail')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={remaining > 0 || isResending}
          onClick={() => void handleResend()}
        >
          {remaining > 0 ? t('auth:forgot.resendIn', { seconds: remaining }) : t('auth:forgot.resend')}
        </Button>
      </div>
    </form>
  );
};

export default ForgotCodeStep;
