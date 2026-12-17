import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { authStorage } from '@/lib/auth/authStorage';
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
  roles: ['admin'],
  permissions: ['dashboard.overview.view'],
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

  it('layout_logs_out_when_me_fails', async () => {
    authStorage.setAccessToken('t1');
    get.mockRejectedValue({ response: { status: 401 } });
    renderWithProviders(tree, { route: '/admin/dashboard' });

    expect(await screen.findByText('LOGIN_PAGE')).toBeInTheDocument();
    expect(authStorage.getAccessToken()).toBeNull();
    expect(document.body.textContent).not.toContain('أحمد');
    expect(screen.queryByText('OUTLET_CONTENT')).not.toBeInTheDocument();
  });
});
