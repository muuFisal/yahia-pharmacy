import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { DashboardContext } from '../context/DashboardContext';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { DashboardSidebar } from './DashboardSidebar';
import { NewOrdersContext } from '../orders/context/NewOrdersContext';

describe('DashboardSidebar groups', () => {
  it('ends the Content group before Settings with a divider', () => {
    renderDashboardPage(<DashboardSidebar />, {
      permissions: [PERMISSIONS.CONTENT.PAGES_LIST, PERMISSIONS.SETTINGS.SEO_VIEW, PERMISSIONS.STAFF.LIST],
    });
    const heading = screen.getByText('Content');
    const pages = screen.getByRole('link', { name: /Pages/ });
    const settings = screen.getByRole('link', { name: /Settings/ });
    const nodes = Array.from(document.querySelectorAll('nav > *'));
    const at = (el: Element) => nodes.findIndex((n) => n === el || n.contains(el));
    expect(at(heading)).toBeLessThan(at(pages));
    expect(at(settings)).toBeGreaterThan(at(pages));
    const between = nodes.slice(at(pages) + 1, at(settings));
    expect(between.some((n) => n.getAttribute('role') === 'separator')).toBe(true);
  });

  it('shows the Catalog group only for admins who may list categories', () => {
    const { unmount } = renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.STAFF.LIST] });
    expect(screen.queryByText('Catalog')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Categories/ })).not.toBeInTheDocument();
    unmount();
    renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.CATALOG.CATEGORIES_LIST] });
    expect(screen.getByText('Catalog')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Categories/ })).toBeInTheDocument();
  });

  it('shows the Products link only for admins who may list products', () => {
    const { unmount } = renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.CATALOG.CATEGORIES_LIST] });
    expect(screen.queryByRole('link', { name: /Products/ })).not.toBeInTheDocument();
    unmount();
    renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.CATALOG.PRODUCTS_LIST] });
    expect(screen.getByText('Catalog')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Products/ })).toBeInTheDocument();
  });
});

describe('DashboardSidebar orders badge', () => {
  it('shows the new-orders count on the Orders link', () => {
    renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 4, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.ORDERS.LIST] },
    );
    const link = screen.getByRole('link', { name: /Orders/ });
    expect(link).toHaveTextContent('4');
    expect(screen.getByRole('link', { name: /Orders.*4 new orders/ })).toBeInTheDocument();
    expect(screen.getByText('4', { selector: '[aria-hidden="true"]' })).toBeInTheDocument();
  });

  it('caps a big count and hides the badge at zero', () => {
    const { unmount } = renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 250, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.ORDERS.LIST] },
    );
    expect(screen.getByRole('link', { name: /Orders/ })).toHaveTextContent('99+');
    unmount();
    renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 0, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.ORDERS.LIST] },
    );
    expect(screen.queryByText(/new orders/)).not.toBeInTheDocument();
  });

  it('shows neither the Orders link nor a badge without orders.orders.list', () => {
    renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 4, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.CATALOG.PRODUCTS_LIST] },
    );
    expect(screen.queryByRole('link', { name: /Orders/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/new orders/)).not.toBeInTheDocument();
  });
});

describe('DashboardSidebar orders badge accessibility', () => {
  const collapsed = (count: number) =>
    renderWithProviders(
      <DashboardContext.Provider
        value={{
          isCollapsed: true,
          setIsCollapsed: () => {},
          isMobileOpen: false,
          setIsMobileOpen: () => {},
          adminProfile: null as never,
          userPermissions: [PERMISSIONS.ORDERS.LIST],
          userRoles: [],
          refreshPermissions: async () => {},
        }}
      >
        <NewOrdersContext.Provider value={{ count, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>
      </DashboardContext.Provider>,
      { language: 'en' },
    );

  it('names the badge for screen readers, singular and plural, with the visible number hidden from them', () => {
    const { unmount } = renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 1, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.ORDERS.LIST] },
    );
    expect(screen.getByRole('link', { name: /1 new order$/ })).toBeInTheDocument();
    unmount();
    renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 3, arrivals: 0 }}><DashboardSidebar /></NewOrdersContext.Provider>,
      { permissions: [PERMISSIONS.ORDERS.LIST] },
    );
    const text = screen.getByText('3 new orders');
    expect(text).toHaveClass('sr-only');
    expect(screen.getByText('3', { selector: 'span' })).toHaveAttribute('aria-hidden', 'true');
  });

  it('still announces the count when the sidebar is collapsed', () => {
    collapsed(5);
    expect(screen.getByRole('link', { name: /^Orders\s*5 new orders$/ })).toBeInTheDocument();
  });
});

describe('DashboardSidebar customers link', () => {
  it('shows Customers (to the list route) only with customers.customers.list', () => {
    const { unmount } = renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.ORDERS.LIST] });
    expect(screen.queryByRole('link', { name: /Customers/ })).not.toBeInTheDocument();
    unmount();
    renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.CUSTOMERS.LIST] });
    expect(screen.getByRole('link', { name: /Customers/ })).toHaveAttribute('href', '/admin/dashboard/customers');
  });
});

describe('DashboardSidebar access and labels', () => {
  const collapsedWith = (permissions: string[]) =>
    renderWithProviders(
      <DashboardContext.Provider
        value={{
          isCollapsed: true,
          setIsCollapsed: () => {},
          isMobileOpen: false,
          setIsMobileOpen: () => {},
          adminProfile: null as never,
          userPermissions: permissions as never,
          userRoles: [],
          refreshPermissions: async () => {},
        }}
      >
        <DashboardSidebar />
      </DashboardContext.Provider>,
      { language: 'en', route: '/admin/dashboard/staff' },
    );

  it('names the collapsed "back to website" link and the collapse toggle by text, not by icon ligature', () => {
    collapsedWith([PERMISSIONS.STAFF.LIST]);
    expect(screen.getByRole('link', { name: 'Visit Public Website' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: /storefront/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });

  it('shows an array-permission item (Settings) when any one of its keys is held', () => {
    const { unmount } = renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.SETTINGS.PRIVACY_VIEW] });
    expect(screen.getByRole('link', { name: /Settings/ })).toBeInTheDocument();
    unmount();
    renderDashboardPage(<DashboardSidebar />, { permissions: [PERMISSIONS.STAFF.LIST] });
    expect(screen.queryByRole('link', { name: /Settings/ })).not.toBeInTheDocument();
  });

  it('marks the overview link active only on its exact path', () => {
    collapsedWith([PERMISSIONS.DASHBOARD.OVERVIEW_VIEW, PERMISSIONS.STAFF.LIST]);
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Staff' })).toHaveAttribute('aria-current', 'page');
  });
});
