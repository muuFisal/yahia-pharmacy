import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import DashboardSidebar from '@/features/dashboard/components/DashboardSidebar';
import DashboardNavbar from '@/features/dashboard/components/DashboardNavbar';
import { DashboardContext } from '@/features/dashboard/context/DashboardContext';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import RouteTranslationBoundary from '@/components/layout/RouteTranslationBoundary';
import LoadingScreen from '@/components/shared/LoadingScreen';
import type { DashboardUser } from '@/types/api';

export const DashboardLayout: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(pathname);

  const hasToken = DashboardAuthService.isAuthenticated();

  // Shared Layout States
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('adminSidebarCollapsed') === 'true';
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // The profile always comes from the server (getMe); nothing is cached or faked.
  const [adminProfile, setAdminProfile] = useState<DashboardUser | null>(null);

  const refreshPermissions = useCallback(async () => {
    const freshUser = await DashboardAuthService.getMe();
    setAdminProfile(freshUser);
  }, []);

  useEffect(() => {
    if (!hasToken) return;
    let cancelled = false;
    DashboardAuthService.getMe()
      .then((user) => {
        if (!cancelled) setAdminProfile(user);
      })
      .catch(async () => {
        if (cancelled) return;
        await DashboardAuthService.logout();
        navigate('/admin/login', { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [hasToken, navigate]);

  useEffect(() => {
    localStorage.setItem('adminSidebarCollapsed', String(isCollapsed));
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

  if (!hasToken) {
    return <Navigate to="/admin/login" replace />;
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
        userRoles: adminProfile.roles,
        refreshPermissions,
      }}
    >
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
            className="flex-grow overflow-y-auto p-8 bg-dashboard-canvas dark:bg-dashboard-canvas transition-colors duration-300"
          >
            <RouteTranslationBoundary>
              <Outlet />
            </RouteTranslationBoundary>
          </main>
        </div>
      </div>
    </DashboardContext.Provider>
  );
};

export default DashboardLayout;
