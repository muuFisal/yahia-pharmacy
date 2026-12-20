import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDashboard } from '../context/DashboardContext';
import ThemeSwitcher from '@/components/layout/Navbar/ThemeSwitcher';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { useToast } from '@/hooks/useToast';
import LanguageSwitcher from '@/components/layout/Navbar/LanguageSwitcher';
import { useConfirmLeave } from '@/app/leaveGuardContext';

export const DashboardNavbar: React.FC = () => {
  const { t } = useTranslation();
  const { isMobileOpen, setIsMobileOpen, adminProfile } = useDashboard();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const confirmLeave = useConfirmLeave();
  const initials = adminProfile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const primaryRole = adminProfile.roles[0];
  const primaryRoleLabel = primaryRole ? primaryRole.display_name || primaryRole.name : null;

  const handleLogout = async () => {
    // Ask about unsaved edits BEFORE revoking the session: "Stay here" must keep both the session and the form.
    // Once confirmed, the guard lets the redirect to the login page below through without a second dialog.
    if (!(await confirmLeave('/admin/login'))) return;
    try {
      await DashboardAuthService.logout();
      showToast(t('auth:logout.success'), 'info');
      navigate('/admin/login', { replace: true });
    } catch (e) {
      console.error(e);
      navigate('/admin/login', { replace: true });
    }
  };

  return (
    <header className="h-16 bg-panel dark:bg-panel border-b border-outline-variant/10 px-4 md:px-6 flex items-center justify-between shrink-0 transition-colors duration-300">
      {/* Start: Mobile Hamburger */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="lg:hidden w-10 h-10 rounded-xl hover:bg-surface-hover dark:hover:bg-surface-hover flex items-center justify-center text-on-surface-variant"
          aria-label={t('dashboard:navbar.toggleMenu')}
        >
          <span className="material-symbols-outlined text-icon-2xl">menu</span>
        </button>
        <span className="font-bold text-on-surface text-sm sm:text-base hidden sm:inline">
          {t('dashboard:title')}
        </span>
      </div>

      {/* End: Language, Theme, User profile & Logout */}
      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher />
        <ThemeSwitcher />

        <div className="h-6 w-[1px] bg-outline-variant/20 mx-1" />

        {/* Admin Profile Info (links to the profile page) */}
        <Link
          to="/admin/dashboard/profile"
          title={t('dashboard:navbar.profile')}
          aria-label={t('dashboard:navbar.profile')}
          className="flex items-center gap-2 rounded-xl px-1 py-1 hover:bg-surface-hover dark:hover:bg-surface-hover transition-colors"
        >
          <div className="w-8 h-8 rounded-full overflow-hidden border border-primary/20 shrink-0 bg-primary text-on-primary flex items-center justify-center text-xs font-bold">
            {adminProfile.avatar_url ? (
              <img
                src={adminProfile.avatar_url}
                alt={adminProfile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{initials}</span>
            )}
          </div>
          <div className="hidden md:flex flex-col text-start">
            <span className="text-xs font-bold text-on-surface leading-tight">
              {adminProfile.name}
            </span>
            {primaryRoleLabel && (
              <span className="text-3xs text-on-surface-variant leading-none">
                {primaryRoleLabel}
              </span>
            )}
          </div>
        </Link>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="w-9 h-9 rounded-xl text-error hover:bg-error/10 flex items-center justify-center transition-colors"
          title={t('auth:logout.submit')}
          aria-label={t('auth:logout.submit')}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">logout</span>
        </button>
      </div>
    </header>
  );
};

export default DashboardNavbar;
