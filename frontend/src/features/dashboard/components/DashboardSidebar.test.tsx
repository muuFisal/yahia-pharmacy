import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { DashboardSidebar } from './DashboardSidebar';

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
