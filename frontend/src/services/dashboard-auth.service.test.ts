import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authStorage } from '@/lib/auth/authStorage';
import type { DashboardUser } from '@/types/api';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { post, get } };
});

import { DashboardAuthService } from './dashboard-auth.service';

const user: DashboardUser = {
  id: 1,
  name: 'Real Admin',
  email: 'real@pharmacy.test',
  phone: null,
  avatar_url: null,
  locale: 'ar',
  is_super_admin: false,
  roles: [{ id: 1, name: 'admin', display_name: 'Admin' }],
  permissions: ['dashboard.overview.view'],
  last_login_at: null,
};

describe('DashboardAuthService', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    authStorage.clear();
    localStorage.clear();
  });

  it('login_rejects_on_401_even_for_admin_like_email', async () => {
    post.mockRejectedValue({ response: { status: 401 } });
    await expect(
      DashboardAuthService.login({ email: 'admin@x.com', password: 'bad' }),
    ).rejects.toBeDefined();
    expect(authStorage.getAccessToken()).toBeNull();
  });

  it('login_rejects_on_network_error_in_dev', async () => {
    post.mockRejectedValue(new Error('Network Error'));
    await expect(
      DashboardAuthService.login({ email: 'admin@x.com', password: 'bad' }),
    ).rejects.toThrow('Network Error');
    expect(authStorage.getAccessToken()).toBeNull();
    expect(DashboardAuthService.isAuthenticated()).toBe(false);
  });

  it('login_rejects_an_empty_token_and_stores_nothing', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { access_token: '  ', token_type: 'Bearer', expires_in: 900, admin: user } },
    });
    await expect(DashboardAuthService.login({ email: 'real@pharmacy.test', password: 'secret' })).rejects.toMatchObject({
      code: 'MALFORMED_RESPONSE',
    });
    expect(authStorage.getAccessToken()).toBeNull();
  });

  it('getMe_rejects_a_profile_without_a_name_or_roles', async () => {
    get.mockResolvedValueOnce({ data: { status: true, code: 200, message: 'ok', data: { ...user, name: null } } });
    await expect(DashboardAuthService.getMe()).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE', status: 0 });
    get.mockResolvedValueOnce({ data: { status: true, code: 200, message: 'ok', data: { ...user, roles: 'admin' } } });
    await expect(DashboardAuthService.getMe()).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' });
    get.mockResolvedValueOnce({ data: { status: true, code: 200, message: 'ok', data: user } });
    await expect(DashboardAuthService.getMe()).resolves.toMatchObject({ name: user.name });
  });

  it('login_stores_token_in_memory_only', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { access_token: 't1', token_type: 'Bearer', expires_in: 900, admin: user } },
    });
    await DashboardAuthService.login({ email: 'real@pharmacy.test', password: 'secret' });
    expect(authStorage.getAccessToken()).toBe('t1');
    expect(DashboardAuthService.isAuthenticated()).toBe(true);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('login_rejects_with_a_typed_ApiError_carrying_the_backend_code', async () => {
    post.mockRejectedValue({
      response: { status: 403, data: { code: 'ACCOUNT_DISABLED', message: 'off' } },
    });
    await expect(
      DashboardAuthService.login({ email: 'a@b.co', password: 'x' }),
    ).rejects.toMatchObject({ status: 403, code: 'ACCOUNT_DISABLED' });
  });

  it('change_password_posts_and_adopts_the_reissued_token', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { access_token: 't9', token_type: 'Bearer', expires_in: 900, admin: user } },
    });
    await DashboardAuthService.changePassword({ current_password: 'a', password: 'b', password_confirmation: 'b' });
    expect(post).toHaveBeenCalledWith('/v1/admin/auth/change-password', expect.any(Object));
    expect(authStorage.getAccessToken()).toBe('t9');
  });

  it('getMe_rejects_when_request_fails', async () => {
    get.mockRejectedValue(new Error('boom'));
    await expect(DashboardAuthService.getMe()).rejects.toThrow();
  });

  it('logout_clears_token_even_if_request_fails', async () => {
    authStorage.setAccessToken('t1');
    post.mockRejectedValue(new Error('offline'));
    await DashboardAuthService.logout();
    expect(authStorage.getAccessToken()).toBeNull();
  });
});
