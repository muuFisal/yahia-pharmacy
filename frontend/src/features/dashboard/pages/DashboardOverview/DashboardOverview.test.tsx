import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), delete: vi.fn(), put: vi.fn() } };
});

import DashboardOverview from './DashboardOverview';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: '', data } });
const ORDER_METRICS = { today_count: 7, new_count: 4, delivered_this_month: 21, delivered_revenue_this_month: '5120.00' };
const PRODUCT_METRICS = { total: 120, active: 100, out_of_stock: 9, on_offer: 14, requires_prescription: 33 };
const ORDERS = PERMISSIONS.ORDERS.VIEW_STATS;
const PRODUCTS = PERMISSIONS.CATALOG.PRODUCTS_VIEW_STATS;

const metricCalls = () => get.mock.calls.map(([url]) => String(url)).filter((u) => u.endsWith('/metrics'));

describe('DashboardOverview', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/orders/metrics')) return Promise.resolve(envelope(ORDER_METRICS));
      if (url.endsWith('/products/metrics')) return Promise.resolve(envelope(PRODUCT_METRICS));
      return Promise.reject(new Error('unexpected ' + url));
    });
  });

  it('renders_no_fake_numbers', async () => {
    // With both stats permissions the cards render real numbers only: the old hardcoded demo values never appear.
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS, PRODUCTS] });
    expect(await screen.findByText('120')).toBeInTheDocument();
    for (const fake of ['1,248', '8,430', '4.8%', '2,350', '+12%']) expect(screen.queryByText(fake)).not.toBeInTheDocument();
  });

  it('refreshes both metric groups on demand, and the greeting emoji is not part of the heading name', async () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS, PRODUCTS] });
    await waitFor(() => expect(metricCalls()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(metricCalls()).toHaveLength(4));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('👋');
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveAccessibleName(/👋/);
  });

  it('shows_both_groups_with_real_numbers_when_permitted', async () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS, PRODUCTS] });
    expect(await screen.findByText('120')).toBeInTheDocument();
    expect(await screen.findByText('21')).toBeInTheDocument();
    expect(screen.getByTestId('order-metrics')).toBeInTheDocument();
    expect(screen.getByTestId('product-metrics')).toBeInTheDocument();
    expect(screen.queryByTestId('overview-empty')).not.toBeInTheDocument();
  });

  it('shows_only_the_orders_group_without_product_stats_permission', async () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS] });
    expect(await screen.findByTestId('order-metrics')).toBeInTheDocument();
    expect(screen.queryByTestId('product-metrics')).not.toBeInTheDocument();
    await waitFor(() => expect(metricCalls()).toHaveLength(1));
    expect(metricCalls()[0]).toMatch(/orders\/metrics$/);
  });

  it('shows_only_the_products_group_without_order_stats_permission', async () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [PRODUCTS] });
    expect(await screen.findByTestId('product-metrics')).toBeInTheDocument();
    expect(screen.queryByTestId('order-metrics')).not.toBeInTheDocument();
    expect(metricCalls().every((u) => /products\/metrics$/.test(u))).toBe(true);
  });

  it('shows_an_empty_state_and_calls_no_metrics_endpoint_with_neither_permission', () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [] });
    expect(screen.getByTestId('overview-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('order-metrics')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-metrics')).not.toBeInTheDocument();
    expect(metricCalls()).toHaveLength(0);
  });

  it('shows_a_failure_message_for_a_group_whose_endpoint_fails', async () => {
    get.mockImplementation((url: string) =>
      url.endsWith('/orders/metrics') ? Promise.reject(new Error('boom')) : Promise.resolve(envelope(PRODUCT_METRICS)),
    );
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS, PRODUCTS] });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(await screen.findByText('120')).toBeInTheDocument();
  });
  it('welcome_banner_text_and_refresh_sit_on_solid_brand_colours_only', async () => {
    renderDashboardPage(<DashboardOverview />, { permissions: [ORDERS] });
    const refresh = await screen.findByRole('button', { name: 'Refresh' });
    const banner = refresh.parentElement as HTMLElement;
    // Solid primary with the derived on-primary text: no fade (a dead `to-primary/80` faded to transparent) and no
    // translucent text or button tints, so the WCAG contrast is the derived pair's in both themes and directions.
    expect(banner).toHaveClass('bg-primary', 'text-on-primary');
    expect(banner.className).not.toMatch(/gradient|to-primary|on-primary-(muted|subtle|outline)|\/\d/);
    expect(refresh).toHaveClass('bg-on-primary', 'text-primary');
    expect(refresh.className).not.toMatch(/on-primary-(subtle|outline)|text-on-primary\b/);
  });
});
