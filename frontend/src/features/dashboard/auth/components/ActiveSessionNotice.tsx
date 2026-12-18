import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import AuthShell from './AuthShell';

interface ActiveSessionNoticeProps {
  /** Called once the admin signed out, so the guarded (guest-only) screen can render. */
  onSignedOut: () => void;
}

/** Shown instead of a guest-only page (e.g. accept-invitation) while another admin is signed in. */
export const ActiveSessionNotice: React.FC<ActiveSessionNoticeProps> = ({ onSignedOut }) => {
  const { t } = useTranslation('auth');
  const [name, setName] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    DashboardAuthService.getMe()
      .then((me) => {
        if (!cancelled) setName(me.name);
      })
      .catch(() => {
        // Unknown name: the generic message is shown.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = async () => {
    setIsSigningOut(true);
    await DashboardAuthService.logout(); // always clears local state, even if the request fails
    onSignedOut();
  };

  return (
    <AuthShell title={t('activeSession.title')} subtitle={name ? t('activeSession.message', { name }) : t('activeSession.messageNoName')}>
      <div className="flex flex-col gap-3">
        <Button onClick={() => void signOut()} disabled={isSigningOut} className="w-full">
          {isSigningOut ? t('activeSession.signingOut') : t('activeSession.signOut')}
        </Button>
        <Link to="/admin/dashboard" className="text-center text-sm font-semibold text-primary">
          {t('activeSession.toDashboard')}
        </Link>
      </div>
    </AuthShell>
  );
};

export default ActiveSessionNotice;
