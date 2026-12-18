import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import type { ApiError } from '@/lib/api/errors';

interface PasswordFieldsProps {
  password: string;
  confirmation: string;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  error: ApiError | null;
  passwordLabel: string;
  confirmationLabel: string;
}

/** New password + confirmation with the policy shown as helper text (mirrors StrongPassword). */
export const PasswordFields: React.FC<PasswordFieldsProps> = ({
  password,
  confirmation,
  onPasswordChange,
  onConfirmationChange,
  error,
  passwordLabel,
  confirmationLabel,
}) => {
  const { t } = useTranslation('auth');
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Input
          label={passwordLabel}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          error={error?.getFieldError('password')}
        />
        <p className="text-xs text-on-surface-variant">{t('password.rules')}</p>
      </div>
      <Input
        label={confirmationLabel}
        type="password"
        autoComplete="new-password"
        value={confirmation}
        onChange={(e) => onConfirmationChange(e.target.value)}
        error={error?.getFieldError('password_confirmation')}
      />
    </>
  );
};

export default PasswordFields;
