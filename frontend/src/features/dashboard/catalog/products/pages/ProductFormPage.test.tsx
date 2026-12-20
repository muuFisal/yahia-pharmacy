import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { sampleProduct } from '@/test/productFixtures';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import ProductFormPage from './ProductFormPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const entries = (form: FormData) => Object.fromEntries(form.entries());
const Probe = () => <span data-testid="path">{useLocation().pathname}</span>;
const CREATE = [PERMISSIONS.CATALOG.PRODUCTS_CREATE];
const EDIT = [PERMISSIONS.CATALOG.PRODUCTS_UPDATE, PERMISSIONS.CATALOG.PRODUCTS_VIEW];
const select = (container: HTMLElement, name: string) => container.querySelector(`select[name="${name}"]`) as HTMLSelectElement;

describe('ProductFormPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/enums/dosage_forms')) return Promise.resolve(envelope([{ value: 'supplements', label: 'Supplements' }, { value: 'syrup_liquid', label: 'Syrup' }]));
      if (url.endsWith('/enums/target_groups')) return Promise.resolve(envelope([{ value: 'adults', label: 'Adults' }]));
      if (url.endsWith('/catalog/categories')) return Promise.resolve({ data: { status: true, code: 200, message: '', data: [{ id: 3, name: 'Vitamins' }], pagination: { total: 1, per_page: 100, current_page: 1, last_page: 1 } } });
      if (url.endsWith('/products/7')) return Promise.resolve(envelope(sampleProduct()));
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
  });

  const fillCreate = async (container: HTMLElement) => {
    fireEvent.click(await screen.findByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Name \(English\)/), { target: { value: 'Vitamin C 1000' } });
    await waitFor(() => expect(select(container, 'category_id').querySelectorAll('option').length).toBeGreaterThan(1));
    fireEvent.change(select(container, 'category_id'), { target: { value: '3' } });
    fireEvent.change(select(container, 'dosage_form'), { target: { value: 'supplements' } });
    fireEvent.change(select(container, 'target_group'), { target: { value: 'adults' } });
    fireEvent.change(screen.getByLabelText(/^Price/), { target: { value: '100.00' } });
  };

  it('creates, suggests and normalizes the slug, then redirects to the edit screen', async () => {
    post.mockResolvedValue(envelope(sampleProduct({ id: 9 })));
    const { container } = renderDashboardPage(<><ProductFormPage /><Probe /></>, { permissions: CREATE, route: '/p/new', path: '*' });
    await fillCreate(container);
    expect(screen.getByLabelText('Slug')).toHaveValue('vitamin-c-1000');
    expect(screen.queryByLabelText('SKU')).not.toBeInTheDocument();
    expect(screen.queryByText('Gallery')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: ' My Slug_ONE ' } });
    fireEvent.blur(screen.getByLabelText('Slug'));
    expect(screen.getByLabelText('Slug')).toHaveValue('my-slug-one');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/catalog/products');
    const sent = entries(form);
    expect(sent.slug).toBe('my-slug-one');
    expect(sent.price).toBe('100.00');
    expect(sent.category_id).toBe('3');
    expect(sent.dosage_form).toBe('supplements');
    expect(sent['name[en]']).toBe('Vitamin C 1000');
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/admin/dashboard/catalog/products/9/edit'));
  });

  it('blocks the submit while the original price is not above the price', async () => {
    const { container } = renderDashboardPage(<ProductFormPage />, { permissions: CREATE, route: '/p/new', path: '/p/new' });
    await fillCreate(container);
    fireEvent.change(screen.getByLabelText(/^Original price/), { target: { value: '100' } });
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('must be higher');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await new Promise((r) => setTimeout(r, 30));
    expect(post).not.toHaveBeenCalled();
  });

  it('maps a server 422 onto the fields', async () => {
    post.mockRejectedValue({
      isAxiosError: true, message: 'invalid',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: { slug: ['The slug has already been taken'], price: ['The price must be positive'] } } },
    });
    renderDashboardPage(<ProductFormPage />, { permissions: EDIT, route: '/p/7/edit', path: '/p/:id/edit' });
    await waitFor(() => expect(screen.getByLabelText('Slug')).toHaveValue('vitamin-c'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The slug has already been taken')).toBeInTheDocument();
    expect(screen.getByText('The price must be positive')).toBeInTheDocument();
  });

  it('edits with a read-only SKU, the gallery, and posts the update to the item URL', async () => {
    post.mockResolvedValue(envelope(sampleProduct()));
    renderDashboardPage(<ProductFormPage />, { permissions: EDIT, route: '/p/7/edit', path: '/p/:id/edit' });
    await waitFor(() => expect(screen.getByLabelText('SKU')).toHaveValue('P-000007'));
    expect(screen.getByLabelText('SKU')).toHaveAttribute('readonly');
    expect(screen.getByText('Gallery')).toBeInTheDocument();
    expect(screen.getByText('1 / 8')).toBeInTheDocument();
    expect(screen.getByText('Discount: 20%')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Original price/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/catalog/products/7');
    expect(entries(form).compare_at_price).toBe('');
  });
});

describe('ProductFormPage category handling', () => {
  const trashedCategory = () => sampleProduct({ category_id: 99, category: { id: 99, slug: 'old', name: 'Old Category', deleted_at: '2026-01-01T00:00:00+00:00' } });

  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url.endsWith('/enums/dosage_forms')) return Promise.resolve(envelope([{ value: 'supplements', label: 'Supplements' }]));
      if (url.endsWith('/enums/target_groups')) return Promise.resolve(envelope([{ value: 'adults', label: 'Adults' }]));
      if (url.endsWith('/catalog/categories')) {
        const pageNo = config?.params?.page ?? 1;
        const row = pageNo === 1 ? { id: 3, name: 'Vitamins' } : { id: 4, name: 'Skincare' };
        return Promise.resolve({ data: { status: true, code: 200, message: '', data: [row], pagination: { total: 2, per_page: 100, current_page: pageNo, last_page: 2 } } });
      }
      if (url.endsWith('/products/7')) return Promise.resolve(envelope(trashedCategory()));
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
  });

  it('keeps a no-longer-selectable category visible as a disabled option with a notice and shows its 422', async () => {
    post.mockRejectedValue({
      isAxiosError: true, message: 'invalid',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: { category_id: ['The selected category is invalid'] } } },
    });
    const { container } = renderDashboardPage(<ProductFormPage />, { permissions: EDIT, route: '/p/7/edit', path: '/p/:id/edit' });
    expect(await screen.findByText(/no longer available/)).toBeInTheDocument();
    const native = select(container, 'category_id');
    expect(native.value).toBe('99');
    const stale = Array.from(native.options).find((o) => o.value === '99');
    expect(stale?.textContent).toBe('Old Category');
    expect(stale?.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The selected category is invalid')).toBeInTheDocument();
  });

  it('loads every category page for the select', async () => {
    const { container } = renderDashboardPage(<ProductFormPage />, { permissions: CREATE, route: '/p/new', path: '/p/new' });
    await waitFor(() => expect(Array.from(select(container, 'category_id').options).map((o) => o.textContent)).toEqual(['Choose...', 'Vitamins', 'Skincare']));
    const pages = get.mock.calls.filter(([u]) => String(u).endsWith('/catalog/categories')).map(([, c]) => c.params.page);
    expect(pages).toEqual([1, 2]);
  });
});
