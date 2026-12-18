import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { ContentPage } from '../api/pages.types';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import PagesListPage from './PagesListPage';

const row = (over: Partial<ContentPage> = {}): ContentPage => ({
  id: 1, slug: 'shipping', path: '/pages/shipping', title: 'Shipping',
  translations: { title: { en: 'Shipping' }, content: {}, meta_title: {}, meta_description: {} },
  og_image_url: null, is_published: true, is_system: false, sort_order: 0,
  created_at: null, updated_at: '2026-12-01T10:00:00Z', deleted_at: null, ...over,
});
const page = (rows: ContentPage[]) => ({
  data: { status: true, code: 200, message: '', data: rows, pagination: { total: rows.length, per_page: 15, current_page: 1, last_page: 1 } },
});
const failure = (status: number, message: string) => ({
  isAxiosError: true, message, response: { status, data: { status: false, code: status === 403 ? 'FORBIDDEN' : 'SERVER_ERROR', message } },
});
const ALL = Object.values(PERMISSIONS.CONTENT);
const render = (permissions: string[] = ALL) => renderDashboardPage(<PagesListPage />, { permissions });

describe('PagesListPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    del.mockReset();
  });

  it('renders rows with state badges and a view-on-site link only for published pages', async () => {
    get.mockResolvedValue(page([row(), row({ id: 2, slug: 'draft', title: 'Draft page', path: '/pages/draft', is_published: false })]));
    render();
    expect(await screen.findByText('Shipping')).toBeInTheDocument();
    expect(screen.getAllByText('Published').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'View on site' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'New page' })).toBeInTheDocument();
  });

  it('gives system pages a lock badge and no delete action', async () => {
    get.mockResolvedValue(page([row({ id: 3, title: 'Privacy', slug: 'privacy', path: '/privacy', is_system: true }), row()]));
    render();
    await screen.findByText('Privacy');
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
    const privacyRow = screen.getByText('Privacy').closest('tr') as HTMLElement;
    expect(within(privacyRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    get.mockResolvedValue(page([]));
    render();
    expect(await screen.findByText('No pages yet')).toBeInTheDocument();
  });

  it('shows the permission message on 403 and a retry on server errors', async () => {
    get.mockRejectedValue(failure(403, 'Forbidden by policy'));
    const first = render();
    expect(await screen.findByText(/permission|Forbidden/i)).toBeInTheDocument();
    first.unmount();
    get.mockRejectedValue(failure(500, 'boom'));
    render();
    expect(await screen.findByText('Could not load the pages')).toBeInTheDocument();
  });
});
