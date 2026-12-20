import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { Category } from '../api/categories.types';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import CategoriesPage from './CategoriesPage';

const category = (id: number, name: string, products: number, deleted = false): Category => ({
  id, slug: name.toLowerCase(), path: `/categories/${name.toLowerCase()}`, name,
  translations: { name: { en: name }, description: {} },
  image_url: null, is_active: true, sort_order: id, products_count: products,
  created_at: null, updated_at: null, deleted_at: deleted ? '2026-01-01T00:00:00+00:00' : null,
});
const list = (rows: Category[]) => ({
  data: { status: true, code: 200, message: '', data: rows, pagination: { total: rows.length, per_page: 100, current_page: 1, last_page: 1 } },
});
const ALL = Object.values(PERMISSIONS.CATALOG);

describe('CategoriesPage', () => {
  beforeEach(() => {
    [get, post, del].forEach((m) => m.mockReset());
    get.mockResolvedValue(list([category(1, 'Vitamins', 3), category(2, 'Skincare', 0)]));
  });

  it('shows the product count and reorders with the full id list', async () => {
    post.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: [] } });
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    expect(await screen.findByText('Vitamins')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0]);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/catalog/categories/reorder', { ids: [2, 1] }));
  });

  it('switches to the Trash tab, loads trashed rows and offers restore and permanent delete', async () => {
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    await screen.findByText('Vitamins');
    get.mockResolvedValue(list([category(9, 'Old', 0, true)]));
    fireEvent.click(screen.getByRole('tab', { name: 'Trashed' }));
    expect(await screen.findByText('Old')).toBeInTheDocument();
    expect(get.mock.calls.at(-1)?.[1]).toMatchObject({ params: { status: 'trashed' } });
    expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
  });

  it('shows the server message in a toast when a category that has products cannot be deleted', async () => {
    del.mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'Move or delete its products first', errors: {} } },
    });
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    await screen.findByText('Vitamins');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    await screen.findByText(/moved to the trash/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1) as HTMLElement);
    expect(await screen.findByText('Move or delete its products first')).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith('/v1/admin/catalog/categories/1');
  });

  it('hides every action the admin has no permission for', async () => {
    renderDashboardPage(<CategoriesPage />, { permissions: [PERMISSIONS.CATALOG.CATEGORIES_LIST] });
    await screen.findByText('Vitamins');
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New category' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
  });

  it('shows the forbidden state on a 403', async () => {
    get.mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 403, data: { status: false, code: 'FORBIDDEN', message: 'nope', errors: {} } },
    });
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    expect(await screen.findByText('You do not have permission to view categories')).toBeInTheDocument();
  });

  it('offers a retry when the list fails for another reason, and the retry reloads it', async () => {
    get.mockRejectedValueOnce({ isAxiosError: true, message: 'down', response: { status: 500, data: {} } });
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Vitamins')).toBeInTheDocument();
  });

  it('says reordering is off for an over-cap list only on the reorderable view, not in the Trash', async () => {
    const truncated = { ...list([category(1, 'Vitamins', 3)]) };
    truncated.data.pagination = { total: 150, per_page: 100, current_page: 1, last_page: 2 };
    get.mockResolvedValue(truncated);
    renderDashboardPage(<CategoriesPage />, { permissions: ALL });
    await screen.findByText('Vitamins');
    const note = () => screen.queryByText(/Too many categories to load at once/);
    expect(note()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Trashed' }));
    await waitFor(() => expect(get.mock.calls.at(-1)?.[1]).toMatchObject({ params: { status: 'trashed' } }));
    expect(note()).toBeNull();
  });
});
