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
});
