import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { DashboardContext, type DashboardContextType } from '../context/DashboardContext';
import { DashboardSidebar } from '../components/DashboardSidebar';
import { RequirePermission } from './RequirePermission';
import { PERMISSIONS } from '@/config/permissions';

const makeContext = (permissions: string[]): DashboardContextType => ({
  isCollapsed: false,
  setIsCollapsed: () => {},
  isMobileOpen: false,
  setIsMobileOpen: () => {},
  adminProfile: {
    id: 1,
    name: 'Admin',
    email: 'a@test.test',
    phone: null,
    avatar_url: null,
    locale: 'ar',
    is_super_admin: false,
    roles: [{ id: 1, name: 'admin', display_name: 'Admin' }],
    permissions,
    last_login_at: null,
  },
  userPermissions: permissions,
  userRoles: ['admin'],
  refreshPermissions: async () => {},
});

const withContext = (permissions: string[], children: ReactNode) => (
  <DashboardContext.Provider value={makeContext(permissions)}>{children}</DashboardContext.Provider>
);

const guarded = (permission: Parameters<typeof RequirePermission>[0]['permission'], all = false) => (
  <Routes>
    <Route
      path="/admin/dashboard"
      element={
        <RequirePermission permission={permission} all={all}>
          <div>PROTECTED</div>
        </RequirePermission>
      }
    />
    <Route path="/admin/dashboard/forbidden" element={<div>FORBIDDEN_PAGE</div>} />
  </Routes>
);

describe('RequirePermission', () => {
  it('redirects_to_forbidden_without_permission', () => {
    renderWithProviders(withContext([], guarded(PERMISSIONS.DASHBOARD.OVERVIEW_VIEW)), {
      route: '/admin/dashboard',
    });
    expect(screen.getByText('FORBIDDEN_PAGE')).toBeInTheDocument();
    expect(screen.queryByText('PROTECTED')).not.toBeInTheDocument();
  });

  it('renders_children_with_permission', () => {
    renderWithProviders(
      withContext(['dashboard.overview.view'], guarded(PERMISSIONS.DASHBOARD.OVERVIEW_VIEW)),
      { route: '/admin/dashboard' },
    );
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();
  });

  it('accepts_any_of_array', () => {
    renderWithProviders(
      withContext(['dashboard.overview.view'], guarded([PERMISSIONS.DASHBOARD.OVERVIEW_VIEW])),
      { route: '/admin/dashboard' },
    );
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();
  });

  it('accepts any one key of a multi-key array (not all of them) and forbids none', () => {
    const anyOf = [PERMISSIONS.STAFF.UPDATE, PERMISSIONS.STAFF.VIEW];
    const { unmount } = renderWithProviders(withContext([PERMISSIONS.STAFF.VIEW], guarded(anyOf)), { route: '/admin/dashboard' });
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();
    unmount();
    renderWithProviders(withContext([PERMISSIONS.ROLES.LIST], guarded(anyOf)), { route: '/admin/dashboard' });
    expect(screen.getByText('FORBIDDEN_PAGE')).toBeInTheDocument();
  });

  it('renders an unrestricted (null) page for an admin with no permissions', () => {
    renderWithProviders(withContext([], guarded(null)), { route: '/admin/dashboard' });
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();
  });
});

describe('RequirePermission all-of', () => {
  const both = [PERMISSIONS.STAFF.UPDATE, PERMISSIONS.STAFF.VIEW];

  it('forbids when only one of the required permissions is held', () => {
    renderWithProviders(withContext([PERMISSIONS.STAFF.UPDATE], guarded(both, true)), { route: '/admin/dashboard' });
    expect(screen.getByText('FORBIDDEN_PAGE')).toBeInTheDocument();
  });

  it('renders when every required permission is held', () => {
    renderWithProviders(withContext(both, guarded(both, true)), { route: '/admin/dashboard' });
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();
  });
});

describe('DashboardSidebar', () => {
  it('sidebar_hides_items_without_permission', () => {
    const { unmount } = renderWithProviders(withContext([], <DashboardSidebar />), {
      route: '/admin/dashboard',
    });
    expect(screen.queryByRole('link', { name: /نظرة عامة/ })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(withContext(['dashboard.overview.view'], <DashboardSidebar />), {
      route: '/admin/dashboard',
    });
    expect(screen.getByRole('link', { name: /نظرة عامة/ })).toBeInTheDocument();
  });
});
