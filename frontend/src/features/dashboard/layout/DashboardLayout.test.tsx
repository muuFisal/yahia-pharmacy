import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { authStorage } from '@/lib/auth/authStorage';
import { __resetSessionForTests } from '@/lib/auth/session';
import type { DashboardUser } from '@/types/api';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post } };
});

import { DEVELOPER } from '@/config/developer';
import DashboardLayout from './DashboardLayout';

const user: DashboardUser = {
  id: 7,
  name: 'Sara Admin',
  email: 'sara@pharmacy.test',
  phone: null,
  avatar_url: null,
  locale: 'ar',
  is_super_admin: false,
  roles: [{ id: 1, name: 'admin', display_name: 'Admin' }],
  permissions: ['dashboard.overview.view'],
  last_login_at: null,
};

const tree = (
  <Routes>
    <Route path="/admin/login" element={<div>LOGIN_PAGE</div>} />
    <Route path="/admin/dashboard" element={<DashboardLayout />}>
      <Route index element={<div>OUTLET_CONTENT</div>} />
    </Route>
  </Routes>
);

const bareTree = (
  <Routes>
    <Route path="/admin/login" element={<div>LOGIN_PAGE</div>} />
    <Route path="/admin/dashboard/print" element={<DashboardLayout bare />}>
      <Route index element={<div>OUTLET_CONTENT</div>} />
    </Route>
  </Routes>
);

describe('DashboardLayout', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    post.mockResolvedValue({ data: {} });
    authStorage.clear();
    __resetSessionForTests();
  });

  it('layout_redirects_when_no_token', async () => {
    renderWithProviders(tree, { route: '/admin/dashboard' });
    expect(await screen.findByText('LOGIN_PAGE')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('layout_shows_loader_then_children_after_me', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: user } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(screen.queryByText('OUTLET_CONTENT')).not.toBeInTheDocument();
    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    expect(screen.getAllByText('Sara Admin').length).toBeGreaterThan(0);
  });

  it('layout_ends_with_the_developer_credit', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: user } });
    const { container } = renderWithProviders(tree, { route: '/admin/dashboard' });

    await screen.findByText('OUTLET_CONTENT');
    expect(container.querySelector(`main a[href="${DEVELOPER.url}"]`)).toBeInTheDocument();
  });

  it('bare_layout_keeps_the_auth_guard_but_drops_the_sidebar_and_navbar', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: user } });
    renderWithProviders(bareTree, { route: '/admin/dashboard/print' });

    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    expect(screen.queryByText('Sara Admin')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(document.querySelector(`a[href="${DEVELOPER.url}"]`)).toBeNull(); // printed invoices stay the pharmacy's own
    expect(get).toHaveBeenCalled();
  });

  it('bare_layout_never_polls_new_orders_even_with_the_list_permission', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: { ...user, permissions: ['orders.orders.list', 'orders.orders.view'] } } });
    renderWithProviders(bareTree, { route: '/admin/dashboard/print' });

    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(get.mock.calls.filter(([url]) => url === '/v1/admin/orders/new-count')).toHaveLength(0);
  });

  it('bare_layout_redirects_guests_to_login', async () => {
    renderWithProviders(bareTree, { route: '/admin/dashboard/print' });
    expect(await screen.findByText('LOGIN_PAGE')).toBeInTheDocument();
    expect(screen.queryByText('OUTLET_CONTENT')).not.toBeInTheDocument();
  });

  it('restores_session_from_cookie_when_no_token', async () => {
    post.mockResolvedValue({
      data: {
        status: true,
        code: 200,
        message: 'ok',
        data: { access_token: 'fresh', token_type: 'Bearer', expires_in: 900, admin: user },
      },
    });
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: user } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/v1/admin/auth/refresh');
    expect(authStorage.getAccessToken()).toBe('fresh');
  });

  it('layout_logs_out_when_me_fails', async () => {
    authStorage.setAccessToken('t1');
    get.mockRejectedValue({ response: { status: 401 } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('LOGIN_PAGE')).toBeInTheDocument();
    expect(authStorage.getAccessToken()).toBeNull();
    // Local only: the refresh cookie may belong to another tab's live session.
    expect(post).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('أحمد');
    expect(screen.queryByText('OUTLET_CONTENT')).not.toBeInTheDocument();
  });

  it('layout_does_not_revoke_session_on_5xx_me', async () => {
    authStorage.setAccessToken('t1');
    get.mockRejectedValue({ response: { status: 503, data: { code: 'HTTP_503', message: 'down' } } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('إعادة المحاولة')).toBeInTheDocument();
    expect(screen.queryByText('LOGIN_PAGE')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled(); // no logout POST: the shared refresh family stays intact
    expect(authStorage.getAccessToken()).toBe('t1');
  });

  it('layout_does_not_revoke_session_on_network_error_me', async () => {
    authStorage.setAccessToken('t1');
    get.mockRejectedValue({ isAxiosError: true, message: 'Network Error' });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('إعادة المحاولة')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(authStorage.getAccessToken()).toBe('t1');
  });

  it('announces the loader as a status while the profile loads', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: user } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(screen.getByRole('status')).toBe(screen.getByTestId('loading-screen'));
    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    expect(screen.queryByTestId('loading-screen')).not.toBeInTheDocument();
  });

  it('shows the retry screen (not the login page) when there is no token and the restore call fails transiently', async () => {
    post.mockRejectedValue({ response: { status: 503, data: {} } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('إعادة المحاولة')).toBeInTheDocument();
    expect(screen.queryByText('LOGIN_PAGE')).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('still drops a rejected token when the layout unmounted before getMe failed', async () => {
    authStorage.setAccessToken('t1');
    let reject: (reason: unknown) => void = () => {};
    get.mockReturnValue(new Promise((_, r) => { reject = r; }));
    const { unmount } = renderWithProviders(tree, { route: '/admin/dashboard' });
    unmount();
    reject({ response: { status: 401 } });
    await vi.waitFor(() => expect(authStorage.getAccessToken()).toBeNull());
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the retry screen instead of crashing on a malformed profile (no roles)', async () => {
    authStorage.setAccessToken('t1');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: { ...user, roles: undefined } } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('إعادة المحاولة')).toBeInTheDocument();
    expect(authStorage.getAccessToken()).toBe('t1');
    expect(screen.queryByText('OUTLET_CONTENT')).not.toBeInTheDocument();
  });

  it('retry_reloads_profile', async () => {
    authStorage.setAccessToken('t1');
    get
      .mockRejectedValueOnce({ response: { status: 500, data: {} } })
      .mockResolvedValueOnce({ data: { status: true, code: 200, message: 'ok', data: user } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    fireEvent.click(await screen.findByText('إعادة المحاولة'));
    expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  describe('new-order poller', () => {
    const NEW_COUNT = '/v1/admin/orders/new-count';
    const boot = (permissions: string[]) => {
      authStorage.setAccessToken('t1');
      get.mockImplementation((url: string) =>
        Promise.resolve({
          data: { status: true, code: 200, message: 'ok', data: url === NEW_COUNT ? { count: 2 } : { ...user, permissions } },
        }),
      );
      renderWithProviders(tree, { route: '/admin/dashboard', language: 'en' });
    };
    const newCountCalls = () => get.mock.calls.filter(([url]) => url === NEW_COUNT);

    it('polls once and shows the badge with orders.orders.list', async () => {
      boot(['dashboard.overview.view', 'orders.orders.list']);
      expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
      expect(await screen.findByText('2 new orders')).toBeInTheDocument();
      expect(newCountCalls()).toHaveLength(1);
    });

    it('makes no new-count request without orders.orders.list', async () => {
      boot(['dashboard.overview.view']);
      expect(await screen.findByText('OUTLET_CONTENT')).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(newCountCalls()).toHaveLength(0);
      expect(screen.queryByText(/new orders/)).not.toBeInTheDocument();
    });
  });
});
