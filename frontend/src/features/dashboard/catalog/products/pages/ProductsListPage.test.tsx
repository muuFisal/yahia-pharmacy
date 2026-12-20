import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { Product } from '../api/products.types';
import { sampleProduct } from '@/test/productFixtures';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import ProductsListPage from './ProductsListPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: '', data, ...(pagination ? { pagination } : {}) } });
const page = (rows: Product[], extra: object = {}) =>
  envelope(rows, { total: rows.length, per_page: 15, current_page: 1, last_page: 1, ...extra });
const METRICS = { total: 12, active: 9, out_of_stock: 2, on_offer: 4, requires_prescription: 3 };
const ALL = Object.values(PERMISSIONS.CATALOG);
const NO_STATS = ALL.filter((p) => p !== PERMISSIONS.CATALOG.PRODUCTS_VIEW_STATS);

const productCalls = () => get.mock.calls.filter(([url]) => url === '/v1/admin/catalog/products');
const lastProductParams = () => productCalls().at(-1)?.[1]?.params;

describe('ProductsListPage', () => {
  beforeEach(() => {
    [get, post, del].forEach((m) => m.mockReset());
    get.mockImplementation((url: string) => {
      if (url.endsWith('/products/metrics')) return Promise.resolve(envelope(METRICS));
      if (url.endsWith('/catalog/categories')) return Promise.resolve(envelope([{ id: 2, name: 'Skincare' }], { total: 1, per_page: 100, current_page: 1, last_page: 1 }));
      return Promise.resolve(page([sampleProduct(), sampleProduct({ id: 8, sku: 'P-000008', name: 'Plain', brand: null, compare_at_price: null, discount_percent: null, is_offer: false, in_stock: false })]));
    });
  });

  it('renders the rows with SKU, category, offer price and stock', async () => {
    renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    expect(await screen.findByText('Vitamin C')).toBeInTheDocument();
    expect(screen.getByText('P-000007')).toBeInTheDocument();
    expect(screen.getAllByText('Vitamins').length).toBeGreaterThan(0);
    expect(screen.getByText('-20%')).toBeInTheDocument();
    expect(screen.getAllByText('Out of stock').length).toBeGreaterThan(0);
  });

  it('hides the KPI cards and never requests metrics without view_stats', async () => {
    renderDashboardPage(<ProductsListPage />, { permissions: NO_STATS });
    await screen.findByText('Vitamin C');
    expect(screen.queryByTestId('product-metrics')).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/metrics'))).toBe(false);
  });

  it('shows the KPI cards with view_stats', async () => {
    renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    const cards = await screen.findByTestId('product-metrics');
    await waitFor(() => expect(cards).toHaveTextContent('12'));
    expect(cards).toHaveTextContent('Out of stock');
    expect(cards).toHaveTextContent('On offer');
    expect(cards).toHaveTextContent('Requires prescription');
  });

  it('sends the filters as server params (booleans as 1/0) and returns to page 1', async () => {
    const { container } = renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    await screen.findByText('Vitamin C');
    expect(lastProductParams()).toMatchObject({ status: 'active', page: 1 });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'vit' } });
    await waitFor(() => expect(lastProductParams()).toMatchObject({ search: 'vit' }));
    const select = (name: string) => container.querySelector(`select[name="${name}"]`) as HTMLSelectElement;
    await waitFor(() => expect(select('category_id').querySelectorAll('option').length).toBeGreaterThan(1));
    fireEvent.change(select('category_id'), { target: { value: '2' } });
    await waitFor(() => expect(lastProductParams()).toMatchObject({ category_id: 2 }));
    fireEvent.change(select('in_stock'), { target: { value: '0' } });
    await waitFor(() => expect(lastProductParams()).toMatchObject({ in_stock: 0 }));
    fireEvent.change(select('offers'), { target: { value: '1' } });
    await waitFor(() => expect(lastProductParams()).toMatchObject({ offers: 1 }));
    fireEvent.change(select('is_active'), { target: { value: '1' } });
    await waitFor(() => expect(lastProductParams()).toMatchObject({ is_active: 1, offers: 1, in_stock: 0, category_id: 2, search: 'vit' }));
  });

  it('switches to Trash with restore and permanent delete, and pages on request', async () => {
    renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    await screen.findByText('Vitamin C');
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/metrics') ? envelope(METRICS) : page([sampleProduct({ id: 9, name: 'Old', deleted_at: '2026-01-01T00:00:00+00:00' })], { total: 40, last_page: 3 })));
    fireEvent.click(screen.getByRole('tab', { name: 'Trashed' }));
    expect(await screen.findByText('Old')).toBeInTheDocument();
    expect(lastProductParams()).toMatchObject({ status: 'trashed' });
    expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(lastProductParams()).toMatchObject({ status: 'trashed', page: 2 }));
  });

  it('confirms before moving a product to the trash', async () => {
    del.mockResolvedValue(envelope([]));
    renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    await screen.findByText('Vitamin C');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1) as HTMLElement);
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/admin/catalog/products/7'));
  });

  it('hides actions without permission and shows the forbidden state on a 403', async () => {
    const { unmount } = renderDashboardPage(<ProductsListPage />, { permissions: [PERMISSIONS.CATALOG.PRODUCTS_LIST] });
    await screen.findByText('Vitamin C');
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New product' })).not.toBeInTheDocument();
    unmount();
    get.mockRejectedValue({ isAxiosError: true, message: 'x', response: { status: 403, data: { status: false, code: 'FORBIDDEN', message: 'nope', errors: {} } } });
    renderDashboardPage(<ProductsListPage />, { permissions: ALL });
    expect(await screen.findByText('You do not have permission to view products')).toBeInTheDocument();
  });
});

describe('ProductsListPage category filter pages', () => {
  it('collects every category page and shows a notice when the page cap truncates the list', async () => {
    get.mockReset();
    get.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url.endsWith('/catalog/categories')) {
        const n = config?.params?.page ?? 1;
        return Promise.resolve(envelope([{ id: n, name: `Cat ${n}` }], { total: 900, per_page: 100, current_page: n, last_page: 9 }));
      }
      return Promise.resolve(page([sampleProduct()]));
    });
    const { container } = renderDashboardPage(<ProductsListPage />, { permissions: [PERMISSIONS.CATALOG.PRODUCTS_LIST] });
    expect(await screen.findByText(/first 500 categories/)).toBeInTheDocument();
    const select = container.querySelector('select[name="category_id"]') as HTMLSelectElement;
    expect(select.options.length).toBe(6);
  });
});
