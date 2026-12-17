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
  roles: ['admin'],
  permissions: ['dashboard.overview.view'],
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

  it('login_stores_token_in_memory_only', async () => {
    post.mockResolvedValue({
      data: { status: true, code: 200, message: 'ok', data: { token: 't1', user } },
    });
    await DashboardAuthService.login({ email: 'real@pharmacy.test', password: 'secret' });
    expect(authStorage.getAccessToken()).toBe('t1');
    expect(DashboardAuthService.isAuthenticated()).toBe(true);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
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
