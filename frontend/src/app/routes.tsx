import React, { useState } from 'react';
import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Outlet,
  Route,
  RouterProvider,
} from 'react-router-dom';
import RouteErrorFallback from '../components/layout/RouteErrorFallback';
import { lazyRoute, standaloneLazyRoute } from '../components/layout/lazyRouteHelpers';
import MainLayout from '../components/layout/MainLayout';
import AnalyticsGate from '../features/website/privacy/AnalyticsGate';
import {
  importHomePage,
  importProductsPage,
  importProductDetailsPage,
  importCategoryPage,
  importCartPage,
  importOrderSuccessPage,
  importAboutPage,
  importContactPage,
  importContentPage,
  importFaqPage,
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
  importContentPagesListPage,
  importContentPageFormPage,
  importFaqsPage,
  importFaqFormPage,
  importFaqCategoriesPage,
  importFaqCategoryFormPage,
  importCategoriesPage,
  importCategoryFormPage,
  importAdminProductsPage,
  importAdminProductFormPage,
  importAdminOrdersPage,
  importAdminCustomersPage,
  importAdminCustomerDetailsPage,
  importAdminOrderDetailsPage,
  importAdminManualOrderPage,
  importAdminInvoicePage,
  importBareDashboardLayout,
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
  PERMISSIONS.SETTINGS.HOME_VIEW,
  PERMISSIONS.SETTINGS.SEO_VIEW,
  PERMISSIONS.SETTINGS.PLATFORM_VIEW,
  PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW,
  PERMISSIONS.SETTINGS.NAVIGATION_VIEW,
  PERMISSIONS.SETTINGS.MESSAGING_VIEW,
  PERMISSIONS.SETTINGS.PRIVACY_VIEW,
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
    {guarded('content/pages', PERMISSIONS.CONTENT.PAGES_LIST, importContentPagesListPage)}
    {guarded('content/pages/new', PERMISSIONS.CONTENT.PAGES_CREATE, importContentPageFormPage)}
    {guarded('content/pages/:id/edit', [PERMISSIONS.CONTENT.PAGES_UPDATE, PERMISSIONS.CONTENT.PAGES_VIEW], importContentPageFormPage, true)}
    {guarded('content/faqs', PERMISSIONS.CONTENT.FAQS_LIST, importFaqsPage)}
    {guarded('content/faqs/new', PERMISSIONS.CONTENT.FAQS_CREATE, importFaqFormPage)}
    {guarded('content/faqs/:id/edit', [PERMISSIONS.CONTENT.FAQS_UPDATE, PERMISSIONS.CONTENT.FAQS_VIEW], importFaqFormPage, true)}
    {guarded('content/faq-categories', PERMISSIONS.CONTENT.FAQ_CATEGORIES_LIST, importFaqCategoriesPage)}
    {guarded('content/faq-categories/new', PERMISSIONS.CONTENT.FAQ_CATEGORIES_CREATE, importFaqCategoryFormPage)}
    {guarded('content/faq-categories/:id/edit', [PERMISSIONS.CONTENT.FAQ_CATEGORIES_UPDATE, PERMISSIONS.CONTENT.FAQ_CATEGORIES_VIEW], importFaqCategoryFormPage, true)}
    {guarded('catalog/categories', PERMISSIONS.CATALOG.CATEGORIES_LIST, importCategoriesPage)}
    {guarded('catalog/categories/new', PERMISSIONS.CATALOG.CATEGORIES_CREATE, importCategoryFormPage)}
    {guarded('catalog/categories/:id/edit', [PERMISSIONS.CATALOG.CATEGORIES_UPDATE, PERMISSIONS.CATALOG.CATEGORIES_VIEW], importCategoryFormPage, true)}
    {guarded('catalog/products', PERMISSIONS.CATALOG.PRODUCTS_LIST, importAdminProductsPage)}
    {guarded('catalog/products/new', PERMISSIONS.CATALOG.PRODUCTS_CREATE, importAdminProductFormPage)}
    {guarded('catalog/products/:id/edit', [PERMISSIONS.CATALOG.PRODUCTS_UPDATE, PERMISSIONS.CATALOG.PRODUCTS_VIEW], importAdminProductFormPage, true)}
    {guarded('orders', PERMISSIONS.ORDERS.LIST, importAdminOrdersPage)}
    {guarded('orders/new', PERMISSIONS.ORDERS.CREATE, importAdminManualOrderPage)}
    {guarded('orders/:id', PERMISSIONS.ORDERS.VIEW, importAdminOrderDetailsPage)}
    {guarded('customers', PERMISSIONS.CUSTOMERS.LIST, importAdminCustomersPage)}
    {guarded('customers/:id', PERMISSIONS.CUSTOMERS.VIEW, importAdminCustomerDetailsPage)}
    {guarded('settings', SETTINGS_VIEW_PERMISSIONS, importSettingsPage)}
    {guarded('settings/:group', SETTINGS_VIEW_PERMISSIONS, importSettingsPage)}
    <Route path="profile" element={lazyRoute(importProfilePage)} />
    <Route path="forbidden" element={lazyRoute(importForbiddenPage)} />
    <Route path="*" element={lazyRoute(importNotFoundPage)} />
  </>
);

/** Root of every route: the analytics gate needs the router (it reads the location), so it lives here. */
const RootShell: React.FC = () => (
  <>
    {/* Loads analytics only after consent and only on storefront routes; switches it off in the admin area. */}
    <AnalyticsGate />
    <Outlet />
  </>
);

const appRoutes = (
  <Route element={<RootShell />} errorElement={<RouteErrorFallback />}>
        {/* ── Website Routes ── */}
        <Route element={<MainLayout />}>
          <Route index element={lazyRoute(importHomePage)} />
          <Route path="products" element={lazyRoute(importProductsPage)} />
          <Route path="products/:slug" element={lazyRoute(importProductDetailsPage)} />
          <Route path="categories/:slug" element={lazyRoute(importCategoryPage)} />
          <Route path="cart" element={lazyRoute(importCartPage)} />
          <Route path="cart/success" element={lazyRoute(importOrderSuccessPage)} />
          <Route path="about" element={lazyRoute(importAboutPage)} />
          <Route path="contact" element={lazyRoute(importContactPage)} />
          <Route path="faq" element={lazyRoute(importFaqPage)} />
          <Route path="privacy" element={lazyRoute(importContentPage)} />
          <Route path="returns" element={lazyRoute(importContentPage)} />
          <Route path="pages/:slug" element={lazyRoute(importContentPage)} />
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
        {/* The printable invoice: same auth and permission guard, no sidebar or navbar. */}
        <Route path="/admin/dashboard/orders/:id/invoice" element={lazyRoute(importBareDashboardLayout)}>
          <Route
            index
            element={
              <RequirePermission permission={PERMISSIONS.ORDERS.VIEW}>
                {lazyRoute(importAdminInvoicePage)}
              </RequirePermission>
            }
          />
        </Route>
        <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />

        {/* Redirect /admin → /admin/dashboard */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
  </Route>
);

/**
 * A data router (not <BrowserRouter>): `useBlocker` only works there, and the dashboard's unsaved-changes guard
 * (LeaveGuardProvider) needs it. Created once per mount.
 */
export const AppRouter: React.FC = () => {
  const [router] = useState(() => createBrowserRouter(createRoutesFromElements(appRoutes)));
  return <RouterProvider router={router} />;
};
