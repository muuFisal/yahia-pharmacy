import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { FaqCategory } from '../api/faqs.types';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import FaqCategoriesPage from './FaqCategoriesPage';

const category = (id: number, name: string, faqs: number): FaqCategory => ({
  id, name, translations: { name: { en: name } }, is_active: true, sort_order: id, faqs_count: faqs,
  created_at: null, updated_at: null, deleted_at: null,
});
const list = (rows: FaqCategory[]) => ({
  data: { status: true, code: 200, message: '', data: rows, pagination: { total: rows.length, per_page: 100, current_page: 1, last_page: 1 } },
});
const ALL = Object.values(PERMISSIONS.CONTENT);

describe('FaqCategoriesPage', () => {
  beforeEach(() => {
    [get, post, del].forEach((m) => m.mockReset());
    get.mockResolvedValue(list([category(1, 'Orders', 3), category(2, 'Shipping', 0)]));
  });

  it('shows the FAQ count per category and reorders with the full id list', async () => {
    post.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: [] } });
    renderDashboardPage(<FaqCategoriesPage />, { permissions: ALL });
    expect(await screen.findByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0]);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/content/faq-categories/reorder', { ids: [2, 1] }));
  });

  it('shows the server message in a toast when a category that still has FAQs cannot be deleted', async () => {
    del.mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'Move or delete its FAQs first', errors: {} } },
    });
    renderDashboardPage(<FaqCategoriesPage />, { permissions: ALL });
    await screen.findByText('Orders');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    await screen.findByText(/cannot be deleted/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1) as HTMLElement);
    expect(await screen.findByText('Move or delete its FAQs first')).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith('/v1/admin/content/faq-categories/1');
  });
});
