import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { authStorage } from '@/lib/auth/authStorage';
import { restoreSession } from '@/lib/auth/session';
import LoadingScreen from '@/components/shared/LoadingScreen';
import ActiveSessionNotice from '../auth/components/ActiveSessionNotice';

interface RequireGuestProps {
  children?: React.ReactNode;
  /**
   * What to do when an admin session is already active. `redirect` (default) goes to the dashboard;
   * `notice` explains it and offers sign-out (for links meant for someone else, e.g. an invitation).
   */
  whenSignedIn?: 'redirect' | 'notice';
}

type GuestState = 'checking' | 'guest' | 'authenticated';

export const RequireGuest: React.FC<RequireGuestProps> = ({ children, whenSignedIn = 'redirect' }) => {
  const [state, setState] = useState<GuestState>(() =>
    authStorage.getAccessToken() ? 'authenticated' : 'checking',
  );

  // A valid refresh cookie means the admin is already signed in: skip the login form.
  useEffect(() => {
    if (state !== 'checking') return;
    let cancelled = false;
    restoreSession()
      .then((ok) => (ok ? 'authenticated' : 'guest'))
      // Unknown (offline / 5xx): show the form; signing in still works once the server is back.
      .catch((): GuestState => 'guest')
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, [state]);

  if (state === 'authenticated' && whenSignedIn === 'notice') {
    return <ActiveSessionNotice onSignedOut={() => setState('guest')} />;
  }
  if (state === 'authenticated') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (state === 'checking') {
    return <LoadingScreen />;
  }
  return <>{children}</>;
};

export default RequireGuest;
