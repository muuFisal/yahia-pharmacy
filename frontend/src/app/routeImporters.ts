/**
 * Lazy route importers — centralised dynamic import() calls.
 *
 * Each function returns a promise that resolves to a module with a default export.
 * Used by `lazyRoute()` / `standaloneLazyRoute()` helpers for code-splitting.
 */

export type RouteImporter = () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>;

// ── Website Pages ──────────────────────────────────────────────
export const importHomePage = () => import('../features/website/home/pages/HomePage');
export const importProductsPage = () => import('../features/website/products/pages/ProductsPage');
export const importAboutPage = () => import('../features/website/static/pages/AboutPage');
export const importContactPage = () => import('../features/website/static/pages/ContactPage');
export const importNotFoundPage = () => import('../pages/errors/NotFoundPage');

// ── Dashboard Pages ────────────────────────────────────────────
export const importDashboardLayout = () => import('../features/dashboard/layout/DashboardLayout');
export const importAdminLoginPage = () => import('../features/dashboard/pages/auth/AdminLogin');
export const importDashboardOverview = () => import('../features/dashboard/pages/DashboardOverview/DashboardOverview');
export const importForbiddenPage = () => import('../features/dashboard/pages/ForbiddenPage/ForbiddenPage');
export const importForgotPasswordPage = () => import('../features/dashboard/auth/pages/ForgotPasswordPage');
export const importAcceptInvitationPage = () => import('../features/dashboard/auth/pages/AcceptInvitationPage');
export const importProfilePage = () => import('../features/dashboard/profile/pages/ProfilePage');
export const importStaffPage = () => import('../features/dashboard/staff/pages/StaffPage');
export const importStaffFormPage = () => import('../features/dashboard/staff/pages/StaffFormPage');
export const importRolesPage = () => import('../features/dashboard/roles/pages/RolesPage');
export const importRoleFormPage = () => import('../features/dashboard/roles/pages/RoleFormPage');
export const importSettingsPage = () => import('../features/dashboard/settings/pages/SettingsPage');
