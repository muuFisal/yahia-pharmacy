import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import DashboardSidebar from '@/features/dashboard/components/DashboardSidebar';
import DashboardNavbar from '@/features/dashboard/components/DashboardNavbar';
import { DashboardContext } from '@/features/dashboard/context/DashboardContext';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { authStorage } from '@/lib/auth/authStorage';
import { restoreSession, setLoginNotice } from '@/lib/auth/session';
import { storageGet, storageSet } from '@/lib/safeStorage';
import { toApiError } from '@/lib/api/errors';
import { Button } from '@/components/ui/Button/Button';
import { useTranslation } from 'react-i18next';
import { useAdminHead } from '@/lib/seo/useAdminHead';
import RouteTranslationBoundary from '@/components/layout/RouteTranslationBoundary';
import LoadingScreen from '@/components/shared/LoadingScreen';
import { DeveloperCredit } from '@/components/shared/DeveloperCredit';
import { NewOrdersProvider } from '@/features/dashboard/orders/components/NewOrdersProvider';
import { LeaveGuardProvider } from '@/app/LeaveGuardProvider';
import type { DashboardUser } from '@/types/api';

interface DashboardLayoutProps {
  /** Auth, profile and permissions only: no sidebar, navbar or new-order alerts (printable pages). */
  bare?: boolean;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ bare = false }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  useAdminHead();
  const mainRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(pathname);

  // Shared Layout States
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return storageGet('adminSidebarCollapsed') === 'true';
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // The profile always comes from the server (getMe); nothing is cached or faked.
  const [adminProfile, setAdminProfile] = useState<DashboardUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const refreshPermissions = useCallback(async () => {
    const freshUser = await DashboardAuthService.getMe();
    setAdminProfile(freshUser);
  }, []);

  // Mount (and Retry): use the in-memory token, or restore the session from the refresh
  // cookie (page reload), then load the profile from the server.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        if (!authStorage.getAccessToken() && !(await restoreSession())) {
          if (!cancelled) setIsGuest(true);
          return;
        }
        const user = await DashboardAuthService.getMe();
        if (!cancelled) setAdminProfile(user);
      } catch (e) {
        const error = toApiError(e);
        const unauthorized = error.status === 401 || error.code === 'ACCOUNT_DISABLED';
        // A dead token is dead even if this layout unmounted meanwhile: drop it either way, so the
        // next mount does not reuse it. Only the UI reactions below are skipped when cancelled.
        if (unauthorized) authStorage.clear();
        if (cancelled) return;
        if (unauthorized) {
          if (error.code === 'ACCOUNT_DISABLED') setLoginNotice('accountDisabled');
          // Local only: the refresh cookie may belong to another tab's live session, so never call logout().
          navigate('/admin/login', { replace: true });
        } else {
          // Offline / timeout / 5xx: the session is probably fine. Never revoke it (logout is
          // shared by every tab); let the admin retry.
          setLoadError(true);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [navigate, attempt]);

  const retry = () => {
    setLoadError(false);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    storageSet('adminSidebarCollapsed', String(isCollapsed));
  }, [isCollapsed]);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setIsMobileOpen(false); // Close mobile drawer when path changes
    }
  }, [pathname]);

  if (isGuest) {
    return <Navigate to="/admin/login" replace />;
  }

  if (loadError && !adminProfile) {
    return (
      <div className="flex min-h-screen w-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant/10 bg-surface p-8 text-center shadow-lg">
          <span className="material-symbols-outlined mb-3 text-icon-2xl text-error" aria-hidden="true">
            cloud_off
          </span>
          <h1 className="mb-2 text-lg font-bold text-on-surface">{t('loadError.title')}</h1>
          <p className="mb-6 text-sm text-on-surface-variant">{t('loadError.message')}</p>
          <Button onClick={retry}>{t('loadError.retry')}</Button>
        </div>
      </div>
    );
  }

  if (!adminProfile) {
    return <LoadingScreen />;
  }

  return (
    <DashboardContext.Provider
      value={{
        isCollapsed,
        setIsCollapsed,
        isMobileOpen,
        setIsMobileOpen,
        adminProfile,
        userPermissions: adminProfile.permissions,
        userRoles: adminProfile.roles.map((role) => role.name),
        refreshPermissions,
      }}
    >
      <LeaveGuardProvider>
      {bare ? (
        <RouteTranslationBoundary>
          <Outlet />
        </RouteTranslationBoundary>
      ) : (
      <NewOrdersProvider>
      <div className="flex h-screen w-screen overflow-hidden bg-background transition-colors duration-300">
        {/* Sidebar Layout */}
        <DashboardSidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Navbar */}
          <DashboardNavbar />

          {/* Content Body */}
          <main
            ref={mainRef}
            className="grow overflow-y-auto p-8 bg-dashboard-canvas dark:bg-dashboard-canvas transition-colors duration-300"
          >
            <div className="flex min-h-full flex-col">
              <div className="min-w-0 grow">
                <RouteTranslationBoundary>
                  <Outlet />
                </RouteTranslationBoundary>
              </div>
              <DeveloperCredit className="mt-8 self-center" />
            </div>
          </main>
        </div>
      </div>
      </NewOrdersProvider>
      )}
      </LeaveGuardProvider>
    </DashboardContext.Provider>
  );
};

export default DashboardLayout;
