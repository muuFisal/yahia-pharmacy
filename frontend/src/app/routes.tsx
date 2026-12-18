import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazyRoute, standaloneLazyRoute } from '../components/layout/lazyRouteHelpers';
import MainLayout from '../components/layout/MainLayout';
import {
  importHomePage,
  importProductsPage,
  importAboutPage,
  importContactPage,
  importNotFoundPage,
  importDashboardLayout,
  importAdminLoginPage,
  importDashboardOverview,
  importForbiddenPage,
  importForgotPasswordPage,
  importAcceptInvitationPage,
  importProfilePage,
  importStaffPage,
  importStaffFormPage,
  importRolesPage,
  importRoleFormPage,
  importSettingsPage,
} from './routeImporters';
import type { RouteImporter } from './routeImporters';
import { RequireGuest } from '../features/dashboard/guards/RequireGuest';
import { RequirePermission } from '../features/dashboard/guards/RequirePermission';
import { PERMISSIONS, type PermissionKey } from '../config/permissions';

/** A dashboard route behind one permission (unauthorised users land on the 403 page). */
const guarded = (path: string, permission: PermissionKey | PermissionKey[], importer: RouteImporter, all = false) => (
  <Route
    key={path}
    path={path}
    element={<RequirePermission permission={permission} all={all}>{lazyRoute(importer)}</RequirePermission>}
  />
);

const SETTINGS_VIEW_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.SETTINGS.IDENTITY_VIEW,
  PERMISSIONS.SETTINGS.CONTACT_VIEW,
  PERMISSIONS.SETTINGS.SEO_VIEW,
  PERMISSIONS.SETTINGS.PLATFORM_VIEW,
  PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW,
];

// ── Dashboard Routes (nested under DashboardLayout) ─────────
const dashboardRoutes = (
  <>
    <Route
      index
      element={
        <RequirePermission permission={PERMISSIONS.DASHBOARD.OVERVIEW_VIEW}>
          {lazyRoute(importDashboardOverview)}
        </RequirePermission>
      }
    />
 
    {guarded('staff', PERMISSIONS.STAFF.LIST, importStaffPage)}
    {guarded('staff/new', PERMISSIONS.STAFF.CREATE, importStaffFormPage)}
    {guarded('staff/:id/edit', [PERMISSIONS.STAFF.UPDATE, PERMISSIONS.STAFF.VIEW], importStaffFormPage, true)}
    {guarded('roles', PERMISSIONS.ROLES.LIST, importRolesPage)}
    {guarded('roles/new', PERMISSIONS.ROLES.CREATE, importRoleFormPage)}
    {guarded('roles/:id/edit', [PERMISSIONS.ROLES.UPDATE, PERMISSIONS.ROLES.VIEW], importRoleFormPage, true)}
    {guarded('settings', SETTINGS_VIEW_PERMISSIONS, importSettingsPage)}
    {guarded('settings/:group', SETTINGS_VIEW_PERMISSIONS, importSettingsPage)}
    <Route path="profile" element={lazyRoute(importProfilePage)} />
    <Route path="forbidden" element={lazyRoute(importForbiddenPage)} />
    <Route path="*" element={lazyRoute(importNotFoundPage)} />
  </>
);

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* ── Website Routes ── */}
        <Route element={<MainLayout />}>
          <Route index element={lazyRoute(importHomePage)} />
          <Route path="products" element={lazyRoute(importProductsPage)} />
          <Route path="about" element={lazyRoute(importAboutPage)} />
          <Route path="contact" element={lazyRoute(importContactPage)} />
          <Route path="*" element={lazyRoute(importNotFoundPage)} />
        </Route>

        {/* ── Dashboard Routes ── */}
        <Route
          path="/admin/login"
          element={
            <RequireGuest>
              {standaloneLazyRoute(importAdminLoginPage)}
            </RequireGuest>
          }
        />
        <Route
          path="/admin/forgot-password"
          element={
            <RequireGuest>
              {standaloneLazyRoute(importForgotPasswordPage)}
            </RequireGuest>
          }
        />
        <Route
          path="/admin/accept-invitation"
          element={
            <RequireGuest whenSignedIn="notice">
              {standaloneLazyRoute(importAcceptInvitationPage)}
            </RequireGuest>
          }
        />
        <Route path="/admin/dashboard" element={lazyRoute(importDashboardLayout)}>
          {dashboardRoutes}
        </Route>
        <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />

        {/* Redirect /admin → /admin/dashboard */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
