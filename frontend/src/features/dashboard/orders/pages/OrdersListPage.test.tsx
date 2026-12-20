import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { OrderListItem } from '../api/orders.types';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), delete: vi.fn(), put: vi.fn() } };
});

import { useState } from 'react';
import { NewOrdersContext } from '../context/NewOrdersContext';
import OrdersListPage from './OrdersListPage';

const WithArrivals = () => {
  const [arrivals, setArrivals] = useState(0);
  return (
    <NewOrdersContext.Provider value={{ count: arrivals, arrivals }}>
      <button type="button" onClick={() => setArrivals((n) => n + 1)}>simulate-arrival</button>
      <OrdersListPage />
    </NewOrdersContext.Provider>
  );
};

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: '', data, ...(pagination ? { pagination } : {}) } });
const row = (over: Partial<OrderListItem> = {}): OrderListItem => ({
  id: 5,
  number: 'YP-000005',
  status: { value: 'new', label: 'New' },
  source: 'website',
  customer_name: 'Mona Adel',
  customer_phone: '+201001234567',
  items_count: 3,
  total: '245.50',
  // 22:30 UTC on Dec 20 is 00:30 on Dec 21 in Cairo (UTC+2 in winter).
  created_at: '2026-12-20T22:30:00+00:00',
  ...over,
});
const page = (rows: OrderListItem[], extra: object = {}) =>
  envelope(rows, { total: rows.length, per_page: 15, current_page: 1, last_page: 1, ...extra });
const METRICS = { today_count: 7, new_count: 4, delivered_this_month: 21, delivered_revenue_this_month: '5120.00' };
const ALL = Object.values(PERMISSIONS.ORDERS);
const NO_STATS = ALL.filter((p) => p !== PERMISSIONS.ORDERS.VIEW_STATS);

const listCalls = () => get.mock.calls.filter(([url]) => url === '/v1/admin/orders');
const lastParams = () => listCalls().at(-1)?.[1]?.params;

describe('OrdersListPage', () => {
  beforeEach(() => {
    get.mockReset();
    localStorage.clear();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/orders/metrics')) return Promise.resolve(envelope(METRICS));
      return Promise.resolve(page([row(), row({ id: 6, number: 'YP-000006', status: { value: 'delivered', label: 'Delivered' }, source: 'manual', customer_name: 'Omar' })]));
    });
  });

  it('renders number, customer, phone, items, total, status, date in the business timezone and source', async () => {
    renderDashboardPage(<OrdersListPage />, { permissions: ALL, settings: { businessTimezone: 'Africa/Cairo' } });
    const link = await screen.findByRole('link', { name: 'YP-000005' });
    expect(link).toHaveAttribute('href', '/admin/dashboard/orders/5');
    const tr = within(link.closest('tr') as HTMLElement);
    expect(tr.getByText('Mona Adel')).toBeInTheDocument();
    expect(tr.getByText('+201001234567')).toBeInTheDocument();
    expect(tr.getByText('3')).toBeInTheDocument();
    expect(tr.getByText(/245\.50/)).toBeInTheDocument();
    expect(tr.getByText(/Dec 21, 2026/)).toBeInTheDocument();
    expect(tr.getByText('Website')).toBeInTheDocument();
    expect(tr.getByTestId('order-status-new')).toHaveTextContent('New');
    const second = within(screen.getByRole('link', { name: 'YP-000006' }).closest('tr') as HTMLElement);
    expect(second.getByText('Manual')).toBeInTheDocument();
  });

  it('gives every status badge its own token tone', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/metrics') ? envelope(METRICS) : page([
        row({ id: 1, number: 'A1', status: { value: 'new', label: 'New' } }),
        row({ id: 2, number: 'A2', status: { value: 'confirmed', label: 'Confirmed' } }),
        row({ id: 3, number: 'A3', status: { value: 'delivered', label: 'Delivered' } }),
        row({ id: 4, number: 'A4', status: { value: 'cancelled', label: 'Cancelled' } }),
      ])));
    renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    await screen.findByRole('link', { name: 'A1' });
    const tones = ['new', 'confirmed', 'delivered', 'cancelled'].map((s) => screen.getByTestId(`order-status-${s}`).className);
    expect(new Set(tones).size).toBe(4);
    tones.forEach((cls) => expect(cls).not.toMatch(/#[0-9a-f]{3,6}/i));
  });

  it('hides the KPI cards and never requests metrics without view_stats', async () => {
    renderDashboardPage(<OrdersListPage />, { permissions: NO_STATS });
    await screen.findByText('Mona Adel');
    expect(screen.queryByTestId('order-metrics')).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/metrics'))).toBe(false);
  });

  it('shows the KPI cards with view_stats', async () => {
    renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    const cards = await screen.findByTestId('order-metrics');
    await waitFor(() => expect(cards).toHaveTextContent('21'));
    expect(cards).toHaveTextContent('Today');
    expect(cards).toHaveTextContent('New orders');
    expect(cards).toHaveTextContent('Delivered this month');
    expect(cards).toHaveTextContent(/5,?120\.00/);
  });

  it('sends the status tab and every filter as server params and returns to page 1', async () => {
    const { container } = renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    await screen.findByText('Mona Adel');
    expect(lastParams()).toEqual({ page: 1, per_page: 15 });
    fireEvent.click(screen.getByRole('tab', { name: 'Confirmed' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ status: 'confirmed', page: 1 }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mona' } });
    await waitFor(() => expect(lastParams()).toMatchObject({ search: 'mona' }));
    fireEvent.change(container.querySelector('select[name="source"]') as HTMLSelectElement, { target: { value: 'manual' } });
    await waitFor(() => expect(lastParams()).toMatchObject({ source: 'manual' }));
    fireEvent.change(container.querySelector('input[name="date_from"]') as HTMLInputElement, { target: { value: '2026-12-01' } });
    fireEvent.change(container.querySelector('input[name="date_to"]') as HTMLInputElement, { target: { value: '2026-12-20' } });
    await waitFor(() => expect(lastParams()).toEqual({ status: 'confirmed', search: 'mona', source: 'manual', date_from: '2026-12-01', date_to: '2026-12-20', page: 1, per_page: 15 }));
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    await waitFor(() => expect(lastParams()).not.toHaveProperty('status'));
  });

  it('clears the end date when the start date moves past it', async () => {
    const { container } = renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    await screen.findByText('Mona Adel');
    const from = container.querySelector('input[name="date_from"]') as HTMLInputElement;
    const to = container.querySelector('input[name="date_to"]') as HTMLInputElement;
    fireEvent.change(to, { target: { value: '2026-12-10' } });
    fireEvent.change(from, { target: { value: '2026-12-15' } });
    await waitFor(() => expect(to.value).toBe(''));
    await waitFor(() => expect(lastParams()).toMatchObject({ date_from: '2026-12-15' }));
    expect(lastParams()).not.toHaveProperty('date_to');
  });

  it('pages on request', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/metrics') ? envelope(METRICS) : page([row()], { total: 40, last_page: 3 })));
    renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    await screen.findByText('Mona Adel');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ page: 2 }));
  });

  it('shows the empty message, and the forbidden state on a 403', async () => {
    get.mockImplementation((url: string) => Promise.resolve(url.endsWith('/metrics') ? envelope(METRICS) : page([])));
    const { unmount } = renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    expect(await screen.findByText('No orders yet')).toBeInTheDocument();
    unmount();
    get.mockRejectedValue({ isAxiosError: true, message: 'x', response: { status: 403, data: { status: false, code: 'FORBIDDEN', message: 'nope', errors: {} } } });
    renderDashboardPage(<OrdersListPage />, { permissions: [PERMISSIONS.ORDERS.LIST] });
    expect(await screen.findByText(/not allowed|permission/i)).toBeInTheDocument();
  });

  it('persists the sound mute toggle in localStorage', async () => {
    renderDashboardPage(<OrdersListPage />, { permissions: ALL });
    await screen.findByText('Mona Adel');
    const toggle = screen.getByRole('button', { name: 'Mute new-order sound' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(localStorage.getItem('orders_chime_muted')).toBe('1');
    expect(screen.getByRole('button', { name: 'Unmute new-order sound' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Unmute new-order sound' }));
    expect(localStorage.getItem('orders_chime_muted')).toBeNull();
  });

  it('reloads the current page with the same filters, and the KPIs, when a new order arrives (not on the first load)', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/metrics') ? envelope(METRICS) : page([row()], { total: 40, last_page: 3 })));
    renderDashboardPage(<WithArrivals />, { permissions: ALL });
    await screen.findByText('Mona Adel');
    const metricCalls = () => get.mock.calls.filter(([url]) => String(url).endsWith('/metrics')).length;
    fireEvent.click(screen.getByRole('tab', { name: 'New' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ status: 'new' }));
    fireEvent.click(await screen.findByRole('button', { name: '2' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ status: 'new', page: 2 }));
    const listBefore = listCalls().length;
    const metricsBefore = metricCalls();
    fireEvent.click(screen.getByRole('button', { name: 'simulate-arrival' }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listBefore));
    expect(lastParams()).toMatchObject({ status: 'new', page: 2 });
    await waitFor(() => expect(metricCalls()).toBeGreaterThan(metricsBefore));
  });

  it('does not reload just because the page mounts after earlier arrivals', async () => {
    renderDashboardPage(
      <NewOrdersContext.Provider value={{ count: 3, arrivals: 5 }}><OrdersListPage /></NewOrdersContext.Provider>,
      { permissions: ALL },
    );
    await screen.findByText('Mona Adel');
    expect(listCalls()).toHaveLength(1);
  });
});
