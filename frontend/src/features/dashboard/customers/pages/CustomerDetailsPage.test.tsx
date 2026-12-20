import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { CustomerDetails } from '../api/customers.types';
import type { OrderListItem } from '@/features/dashboard/orders/api/orders.types';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), delete: vi.fn(), put: vi.fn() } };
});

import CustomerDetailsPage from './CustomerDetailsPage';

const order = (over: Partial<OrderListItem> = {}): OrderListItem => ({
  id: 5,
  number: 'YP-000005',
  status: { value: 'delivered', label: 'Delivered' },
  source: 'website',
  customer_name: 'Mona Adel',
  customer_phone: '+201001234567',
  items_count: 3,
  total: '245.50',
  created_at: '2026-12-20T22:30:00+00:00',
  ...over,
});
const customer = (over: Partial<CustomerDetails> = {}): CustomerDetails => ({
  id: 3,
  name: 'Mona Adel',
  phone: '+201001234567',
  orders_count: 4,
  delivered_count: 2,
  delivered_total: '1250.50',
  last_order_at: '2026-12-20T22:30:00+00:00',
  created_at: '2026-11-01T10:00:00+00:00',
  last_address: '12 Nile St, Giza',
  orders: [order(), order({ id: 6, number: 'YP-000006', status: { value: 'new', label: 'New' } })],
  ...over,
});
const body = (data: CustomerDetails, pagination: object = { total: 2, per_page: 15, current_page: 1, last_page: 1 }) => ({
  data: { status: true, code: 200, message: '', data, pagination },
});
const VIEW = [PERMISSIONS.CUSTOMERS.VIEW];
const show = (permissions = VIEW) => renderDashboardPage(<CustomerDetailsPage />, { permissions, route: '/customers/3', path: '/customers/:id', settings: { businessTimezone: 'Africa/Cairo' } });
const calls = () => get.mock.calls.filter(([url]) => url === '/v1/admin/customers/3');

describe('CustomerDetailsPage', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(() => Promise.resolve(body(customer())));
  });

  it('shows the customer, the aggregates and the last address', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'Mona Adel' })).toBeInTheDocument();
    expect(screen.getAllByText('+201001234567').length).toBeGreaterThan(0);
    expect(screen.getByText('12 Nile St, Giza')).toBeInTheDocument();
    expect(within(screen.getByTestId('customer-stat-orders_count')).getByText('4')).toBeInTheDocument();
    expect(within(screen.getByTestId('customer-stat-delivered_count')).getByText('2')).toBeInTheDocument();
    expect(within(screen.getByTestId('customer-stat-delivered_total')).getByText(/1,250\.50/)).toBeInTheDocument();
    expect(within(screen.getByTestId('customer-stat-last_order_at')).getByText(/Dec 21, 2026/)).toBeInTheDocument();
  });

  it('lists the customer orders with links to each order', async () => {
    show();
    const link = await screen.findByRole('link', { name: 'YP-000005' });
    expect(link).toHaveAttribute('href', '/admin/dashboard/orders/5');
    expect(screen.getByRole('link', { name: 'YP-000006' })).toBeInTheDocument();
    expect(screen.getByTestId('order-status-delivered')).toBeInTheDocument();
  });

  it('opens WhatsApp with the E.164 phone in a safe new tab', async () => {
    show();
    const wa = await screen.findByRole('link', { name: /WhatsApp/ });
    expect(wa).toHaveAttribute('href', 'https://wa.me/201001234567');
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('requests the next orders page through ?page=', async () => {
    get.mockImplementation((_url: string, config?: { params?: { page?: number } }) =>
      Promise.resolve(body(customer(), { total: 40, per_page: 15, current_page: config?.params?.page ?? 1, last_page: 3 })));
    show();
    await screen.findByRole('link', { name: 'YP-000005' });
    expect(calls().at(-1)?.[1]?.params).toMatchObject({ page: 1 });
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(calls().at(-1)?.[1]?.params).toMatchObject({ page: 2 }));
  });

  it('shows an empty orders message for a customer without orders', async () => {
    get.mockImplementation(() => Promise.resolve(body(customer({ orders: [], orders_count: 0, last_order_at: null, delivered_total: '0.00' }), { total: 0, per_page: 15, current_page: 1, last_page: 1 })));
    show();
    expect(await screen.findByText('This customer has no orders yet')).toBeInTheDocument();
  });

  it('shows not-found and forbidden messages', async () => {
    get.mockImplementation(() => Promise.reject({ isAxiosError: true, response: { status: 404, data: { message: 'x' } } }));
    const first = show();
    expect(await screen.findByRole('alert')).toHaveTextContent('This customer was not found');
    first.unmount();
    get.mockImplementation(() => Promise.reject({ isAxiosError: true, response: { status: 403, data: { message: 'x' } } }));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('You are not allowed to view this customer');
  });

  it('answers a non-numeric id with not-found, without a request and without a useless retry', async () => {
    renderDashboardPage(<CustomerDetailsPage />, { permissions: VIEW, route: '/customers/abc', path: '/customers/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('This customer was not found');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('starts fresh when the id changes: no stale customer, back to page 1', async () => {
    let releaseSecond: () => void = () => {};
    get.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url.endsWith('/customers/4')) {
        return new Promise((resolve) => {
          releaseSecond = () => resolve(body(customer({ id: 4, name: 'Omar Said', orders: [] }), { total: 0, per_page: 15, current_page: 1, last_page: 1 }));
        });
      }
      return Promise.resolve(body(customer(), { total: 40, per_page: 15, current_page: config?.params?.page ?? 1, last_page: 3 }));
    });
    renderDashboardPage(<><CustomerDetailsPage /><Link to="/customers/4">next-customer</Link></>, { permissions: VIEW, route: '/customers/3', path: '/customers/:id' });
    await screen.findByRole('heading', { name: 'Mona Adel' });
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(calls().at(-1)?.[1]?.params).toMatchObject({ page: 2 }));

    fireEvent.click(screen.getByRole('link', { name: 'next-customer' }));
    expect(screen.queryByRole('heading', { name: 'Mona Adel' })).toBeNull();
    const second = get.mock.calls.filter(([url]) => url === '/v1/admin/customers/4');
    expect(second.at(-1)?.[1]?.params).toMatchObject({ page: 1 });
    releaseSecond();
    expect(await screen.findByRole('heading', { name: 'Omar Said' })).toBeInTheDocument();
  });

  it('does not repeat the customer and phone columns in the customer\'s own orders table', async () => {
    show();
    await screen.findByRole('link', { name: 'YP-000005' });
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).not.toContain('Customer');
    expect(headers).not.toContain('Phone');
    expect(headers).toContain('Total');
  });
});
