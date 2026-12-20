import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { authStorage } from '@/lib/auth/authStorage';
import { __resetSessionForTests } from '@/lib/auth/session';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post } };
});

import RequireGuest from './RequireGuest';

const notice = (
  <Routes>
    <Route path="/admin/dashboard" element={<div>DASHBOARD_PAGE</div>} />
    <Route
      path="/admin/accept-invitation"
      element={
        <RequireGuest whenSignedIn="notice">
          <div>INVITE_FORM</div>
        </RequireGuest>
      }
    />
  </Routes>
);

const tree = (
  <Routes>
    <Route path="/admin/dashboard" element={<div>DASHBOARD_PAGE</div>} />
    <Route
      path="/admin/login"
      element={
        <RequireGuest>
          <div>LOGIN_FORM</div>
        </RequireGuest>
      }
    />
  </Routes>
);

describe('RequireGuest', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    authStorage.clear();
    __resetSessionForTests();
  });

  it('restores_a_session_from_the_cookie_and_redirects_to_the_dashboard', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { access_token: 'tk', token_type: 'Bearer', expires_in: 900, admin: {} } },
    });
    renderWithProviders(tree, { route: '/admin/login' });
    expect(await screen.findByText('DASHBOARD_PAGE')).toBeInTheDocument();
    expect(authStorage.getAccessToken()).toBe('tk');
  });

  it('shows_the_login_form_when_there_is_no_session', async () => {
    post.mockRejectedValue({ response: { status: 401, data: { code: 'UNAUTHENTICATED' } } });
    renderWithProviders(tree, { route: '/admin/login' });
    expect(await screen.findByText('LOGIN_FORM')).toBeInTheDocument();
  });

  it('shows_the_login_form_when_the_server_is_unreachable', async () => {
    post.mockRejectedValue({ isAxiosError: true, message: 'Network Error' });
    renderWithProviders(tree, { route: '/admin/login' });
    expect(await screen.findByText('LOGIN_FORM')).toBeInTheDocument();
  });

  it('notice_mode_shows_who_is_signed_in_instead_of_redirecting_and_sign_out_reveals_the_form', async () => {
    authStorage.setAccessToken('live');
    get.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: { name: 'Sara Admin', roles: [], permissions: [] } } });
    post.mockResolvedValue({ data: {} });
    renderWithProviders(notice, { route: '/admin/accept-invitation', language: 'en' });

    expect(await screen.findByText(/signed in as Sara Admin/)).toBeInTheDocument();
    expect(screen.queryByText('DASHBOARD_PAGE')).not.toBeInTheDocument();
    expect(screen.queryByText('INVITE_FORM')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('INVITE_FORM')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(expect.stringContaining('logout'));
    expect(authStorage.getAccessToken()).toBeNull();
  });

  it('default_mode_still_redirects_a_signed_in_admin_to_the_dashboard', async () => {
    authStorage.setAccessToken('live');
    renderWithProviders(tree, { route: '/admin/login' });
    expect(await screen.findByText('DASHBOARD_PAGE')).toBeInTheDocument();
  });
});
