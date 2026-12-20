/**
 * Lazy route importers — centralised dynamic import() calls.
 *
 * Each function returns a promise that resolves to a module with a default export.
 * Used by `lazyRoute()` / `standaloneLazyRoute()` helpers for code-splitting.
 */

export type RouteImporter = () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>;

// ── Website Pages ──────────────────────────────────────────────
export const importHomePage = () => import('../features/website/home/pages/HomePage');
export const importProductsPage = () => import('../features/website/catalog/pages/ProductsPage');
export const importProductDetailsPage = () => import('../features/website/catalog/pages/ProductDetailsPage');
export const importCategoryPage = () => import('../features/website/catalog/pages/CategoryPage');
export const importCartPage = () => import('../features/website/cart/pages/CartPage');
export const importOrderSuccessPage = () => import('../features/website/cart/pages/OrderSuccessPage');
export const importAboutPage = () => import('../features/website/static/pages/AboutPage');
export const importContactPage = () => import('../features/website/static/pages/ContactPage');
export const importContentPage = () => import('../features/website/content/pages/ContentPage');
export const importFaqPage = () => import('../features/website/content/pages/FaqPage');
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
export const importContentPagesListPage = () => import('../features/dashboard/content/pages/pages/PagesListPage');
export const importContentPageFormPage = () => import('../features/dashboard/content/pages/pages/PageFormPage');
export const importFaqsPage = () => import('../features/dashboard/content/faqs/pages/FaqsPage');
export const importFaqFormPage = () => import('../features/dashboard/content/faqs/pages/FaqFormPage');
export const importFaqCategoriesPage = () => import('../features/dashboard/content/faqs/pages/FaqCategoriesPage');
export const importCategoriesPage = () => import('../features/dashboard/catalog/categories/pages/CategoriesPage');
export const importCategoryFormPage = () => import('../features/dashboard/catalog/categories/pages/CategoryFormPage');
export const importAdminProductsPage = () => import('../features/dashboard/catalog/products/pages/ProductsListPage');
export const importAdminProductFormPage = () => import('../features/dashboard/catalog/products/pages/ProductFormPage');
export const importAdminOrdersPage = () => import('../features/dashboard/orders/pages/OrdersListPage');
export const importAdminOrderDetailsPage = () => import('../features/dashboard/orders/pages/OrderDetailsPage');
export const importAdminCustomersPage = () => import('../features/dashboard/customers/pages/CustomersListPage');
export const importAdminCustomerDetailsPage = () => import('../features/dashboard/customers/pages/CustomerDetailsPage');
export const importAdminInvoicePage = () => import('../features/dashboard/orders/pages/InvoicePage');
export const importBareDashboardLayout = () => import('../features/dashboard/layout/BareDashboardLayout');
export const importAdminManualOrderPage = () => import('../features/dashboard/orders/pages/ManualOrderPage');
export const importFaqCategoryFormPage = () => import('../features/dashboard/content/faqs/pages/FaqCategoryFormPage');
