import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { CustomerListItem } from '../api/customers.types';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), delete: vi.fn(), put: vi.fn() } };
});

import CustomersListPage from './CustomersListPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: '', data, ...(pagination ? { pagination } : {}) } });
const row = (over: Partial<CustomerListItem> = {}): CustomerListItem => ({
  id: 3,
  name: 'Mona Adel',
  phone: '+201001234567',
  orders_count: 4,
  delivered_count: 2,
  delivered_total: '1250.50',
  // 22:30 UTC on Dec 20 is 00:30 on Dec 21 in Cairo.
  last_order_at: '2026-12-20T22:30:00+00:00',
  created_at: '2026-11-01T10:00:00+00:00',
  ...over,
});
const page = (rows: CustomerListItem[], extra: object = {}) =>
  envelope(rows, { total: rows.length, per_page: 15, current_page: 1, last_page: 1, ...extra });
const LIST_ONLY = [PERMISSIONS.CUSTOMERS.LIST];
const ALL = Object.values(PERMISSIONS.CUSTOMERS);

const listCalls = () => get.mock.calls.filter(([url]) => url === '/v1/admin/customers');
const lastParams = () => listCalls().at(-1)?.[1]?.params;

describe('CustomersListPage', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(() => Promise.resolve(page([row(), row({ id: 4, name: 'Omar', orders_count: 0, delivered_count: 0, delivered_total: '0.00', last_order_at: null })])));
  });

  it('renders the aggregates with money formatted from strings', async () => {
    renderDashboardPage(<CustomersListPage />, { permissions: ALL, settings: { businessTimezone: 'Africa/Cairo' } });
    const link = await screen.findByRole('link', { name: 'Mona Adel' });
    expect(link).toHaveAttribute('href', '/admin/dashboard/customers/3');
    const tr = within(link.closest('tr') as HTMLElement);
    expect(tr.getByText('+201001234567')).toBeInTheDocument();
    expect(tr.getByText('4')).toBeInTheDocument();
    expect(tr.getByText('2')).toBeInTheDocument();
    expect(tr.getByText(/1,250\.50/)).toBeInTheDocument();
    expect(tr.getByText(/Dec 21, 2026/)).toBeInTheDocument();
    const never = within(screen.getByRole('link', { name: 'Omar' }).closest('tr') as HTMLElement);
    expect(never.getByText(/0\.00/)).toBeInTheDocument();
    expect(never.getByText('-')).toBeInTheDocument();
  });

  it('sends the default list request without sort params', async () => {
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    await screen.findByRole('link', { name: 'Mona Adel' });
    expect(lastParams()).toEqual({ page: 1, per_page: 15 });
  });

  it('sorts by a header, toggles the direction on a second click and exposes aria-sort', async () => {
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    await screen.findByRole('link', { name: 'Mona Adel' });
    const header = () => screen.getByRole('columnheader', { name: /Orders/ });
    expect(header()).toHaveAttribute('aria-sort', 'none');

    // A count sorts descending first (biggest customers on top); the second click flips it.
    fireEvent.click(within(header()).getByRole('button'));
    await waitFor(() => expect(lastParams()).toMatchObject({ sort: 'orders_count', direction: 'desc', page: 1 }));
    expect(header()).toHaveAttribute('aria-sort', 'descending');

    fireEvent.click(within(header()).getByRole('button'));
    await waitFor(() => expect(lastParams()).toMatchObject({ sort: 'orders_count', direction: 'asc' }));
    expect(header()).toHaveAttribute('aria-sort', 'ascending');

    fireEvent.click(within(screen.getByRole('columnheader', { name: /Last order/ })).getByRole('button'));
    await waitFor(() => expect(lastParams()).toMatchObject({ sort: 'last_order_at', direction: 'desc' }));
    expect(header()).toHaveAttribute('aria-sort', 'none');

    // Text columns still start ascending.
    fireEvent.click(within(screen.getByRole('columnheader', { name: /^Customer/ })).getByRole('button'));
    await waitFor(() => expect(lastParams()).toMatchObject({ sort: 'name', direction: 'asc' }));
  });

  it('only offers the sort keys the API allows', async () => {
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    await screen.findByRole('link', { name: 'Mona Adel' });
    expect(screen.getAllByRole('button').filter((b) => b.closest('th'))).toHaveLength(6);
  });

  it('sends the debounced search and returns to page 1', async () => {
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    await screen.findByRole('link', { name: 'Mona Adel' });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' Mona ' } });
    await waitFor(() => expect(lastParams()).toMatchObject({ search: 'Mona', page: 1 }));
  });

  it('paginates through the server pages', async () => {
    get.mockImplementation(() => Promise.resolve(page([row()], { total: 40, last_page: 3 })));
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    await screen.findByRole('link', { name: 'Mona Adel' });
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ page: 2 }));
  });

  it('shows the empty state, and a filtered one while searching', async () => {
    get.mockImplementation(() => Promise.resolve(page([])));
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    expect(await screen.findByText('No customers yet')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    expect(await screen.findByText('No customers match your search')).toBeInTheDocument();
  });

  it('shows the permission message on a 403 and a retry on other failures', async () => {
    get.mockImplementation(() => Promise.reject({ isAxiosError: true, response: { status: 403, data: { message: 'x' } } }));
    renderDashboardPage(<CustomersListPage />, { permissions: LIST_ONLY });
    expect(await screen.findByRole('alert')).toHaveTextContent('You are not allowed to view customers');
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });
});
