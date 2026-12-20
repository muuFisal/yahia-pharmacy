import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDashboard } from '../context/DashboardContext';
import { useBranding } from '@/hooks/useBranding';
import { BrandMark } from '@/components/shared/BrandMark';
import { cn } from '@/lib/cn';
import { usePermissions } from '@/hooks/usePermissions';
import { DASHBOARD_NAV_ITEMS } from '../dashboard.routes';
import { useNewOrders } from '../orders/context/NewOrdersContext';

const MAX_BADGE = 99;

export const DashboardSidebar: React.FC = () => {
  const { t } = useTranslation();
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useDashboard();
  const { brandName } = useBranding();
  const { isAllowed } = usePermissions();
  const { count: newOrders } = useNewOrders();

  const navItems = DASHBOARD_NAV_ITEMS.filter((item) => isAllowed(item.permission)).map((item) => ({
    to: item.path,
    label: t(item.labelKey),
    icon: item.icon,
    end: item.end === true,
    groupKey: item.groupKey ?? null,
    group: item.groupKey ? t(item.groupKey) : null,
    badge: item.badge === 'newOrders' ? newOrders : 0,
  }));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface dark:bg-panel border-e border-outline-variant/10 transition-colors duration-300">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-outline-variant/10">
        <Link to="/admin/dashboard" className="flex items-center gap-2 min-w-0">
          <BrandMark className="h-8 w-auto object-contain shrink-0" fallbackClassName="h-8 w-8" />
          {!isCollapsed && (
            <span className="font-bold text-on-surface truncate text-base">
              {brandName}
            </span>
          )}
        </Link>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex w-8 h-8 rounded-lg hover:bg-surface-container-high dark:hover:bg-surface-hover items-center justify-center text-on-surface-variant transition-colors"
          title={isCollapsed ? t('common:a11y.expandSidebar') : t('common:a11y.collapseSidebar')}
          aria-label={isCollapsed ? t('common:a11y.expandSidebar') : t('common:a11y.collapseSidebar')}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-icon-lg">
            {isCollapsed ? 'menu_open' : 'menu'}
          </span>
        </button>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item, index) => (
          <React.Fragment key={item.to}>
            {item.groupKey !== (navItems[index - 1]?.groupKey ?? null) && index > 0 && (
              item.group && !isCollapsed ? (
                <p className="px-3 pb-1 pt-4 text-xs font-semibold text-on-surface-variant">{item.group}</p>
              ) : (
                <hr role="separator" className="border-outline-variant/20" />
              )
            )}
            {index === 0 && item.group && !isCollapsed && (
              <p className="px-3 pb-1 pt-2 text-xs font-semibold text-on-surface-variant">{item.group}</p>
            )}
          <NavLink
            to={item.to}
            end={item.end}
            onClick={() => setIsMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-primary text-on-primary shadow-md shadow-primary/25'
                  : 'text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-surface-hover hover:text-on-surface'
              )
            }
            title={isCollapsed ? item.label : undefined}
          >
            <span aria-hidden="true" className="material-symbols-outlined text-icon-lg shrink-0">
              {item.icon}
            </span>
            {!isCollapsed ? <span className="truncate">{item.label}</span> : <span className="sr-only">{item.label}</span>}
            {item.badge > 0 && (
              <span
                className={cn(
                  'flex h-5 min-w-5 items-center justify-center rounded-full bg-error-accent px-1.5 text-3xs font-bold text-white',
                  isCollapsed ? 'absolute end-1 top-1' : 'ms-auto',
                )}
              >
                <span aria-hidden="true">{item.badge > MAX_BADGE ? `${MAX_BADGE}+` : item.badge}</span>
                <span className="sr-only">{t('dashboard:orders.badge', { count: item.badge })}</span>
              </span>
            )}
          </NavLink>
          </React.Fragment>
        ))}
      </nav>

      {/* Back to Website Link */}
      <div className="p-3 border-t border-outline-variant/10">
        <Link
          to="/"
          title={isCollapsed ? t('dashboard:nav.viewSite') : undefined}
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-surface-hover hover:text-primary transition-colors"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-icon-md">storefront</span>
          {/* Collapsed: the label stays for assistive tech, so the link is never named by the icon ligature. */}
          <span className={isCollapsed ? 'sr-only' : undefined}>{t('dashboard:nav.viewSite')}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block h-screen transition-all duration-300 z-30 shrink-0',
          isCollapsed ? 'w-16' : 'w-64'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full shadow-2xl z-10 animate-slide-in">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardSidebar;
