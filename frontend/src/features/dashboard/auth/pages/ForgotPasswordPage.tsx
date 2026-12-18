import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthShell from '../components/AuthShell';
import ForgotEmailStep from '../components/ForgotEmailStep';
import ForgotCodeStep from '../components/ForgotCodeStep';
import ForgotResetStep from '../components/ForgotResetStep';

type Step = { name: 'email' } | { name: 'code'; email: string } | { name: 'reset'; email: string; resetToken: string };

/** Three steps: email -> 6-digit code -> new password. Ends on the login page. */
export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation('auth');
  const [step, setStep] = useState<Step>({ name: 'email' });

  const heading =
    step.name === 'email'
      ? { title: t('forgot.title'), subtitle: t('forgot.subtitle') }
      : step.name === 'code'
        ? { title: t('forgot.codeTitle'), subtitle: t('forgot.title') }
        : { title: t('forgot.resetTitle'), subtitle: t('forgot.title') };

  return (
    <AuthShell title={heading.title} subtitle={heading.subtitle}>
      {step.name === 'email' && <ForgotEmailStep onSent={(email) => setStep({ name: 'code', email })} />}
      {step.name === 'code' && (
        <ForgotCodeStep
          email={step.email}
          onVerified={(resetToken) => setStep({ name: 'reset', email: step.email, resetToken })}
          onChangeEmail={() => setStep({ name: 'email' })}
        />
      )}
      {step.name === 'reset' && <ForgotResetStep email={step.email} resetToken={step.resetToken} />}
      <div className="mt-6 text-center">
        <Link to="/admin/login" className="text-sm font-semibold text-primary">
          {t('forgot.backToLogin')}
        </Link>
      </div>
    </AuthShell>
  );
};

export default ForgotPasswordPage;
