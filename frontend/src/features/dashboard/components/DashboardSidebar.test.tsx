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
});
