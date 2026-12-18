import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put, delete: vi.fn() } };
});

import StaffFormPage from './StaffFormPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: 'ok', data, pagination } });
const roleRow = (id: number, name: string, is_super_admin = false) => ({
  id, name, display_name: name, description: null, translations: { display_name: {}, description: {} },
  is_system: false, is_super_admin, admins_count: 0, permission_names: [], created_at: null, deleted_at: null,
});
const memberBody = (status: string, emailLocked = status === 'active') => ({
  id: 7, name: 'Sara', email: 'sara@yahia.test', phone: null, avatar_url: null, locale: 'ar', is_active: true,
  is_super_admin: false, email_locked: emailLocked, status, status_label: status, roles: [{ id: 2, display_name: 'Cashier' }],
  last_login_at: null, created_at: null, deleted_at: null,
});

describe('StaffFormPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/roles')) return Promise.resolve(envelope([roleRow(2, 'Cashier'), roleRow(1, 'Owner', true)], { total: 2, per_page: 100, current_page: 1, last_page: 1 }));
      if (url.endsWith('/staff/7')) return Promise.resolve(envelope(memberBody('active')));
      if (url.endsWith('/staff/8')) return Promise.resolve(envelope(memberBody('inactive', false)));
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
  });

  it('creates a staff member with the chosen roles and hides the super-admin role from non-super editors', async () => {
    post.mockResolvedValue(envelope(memberBody('invited')));
    renderDashboardPage(<StaffFormPage />, {
      permissions: [PERMISSIONS.STAFF.CREATE, PERMISSIONS.ROLES.LIST], route: '/staff/new', path: '/staff/new',
    });
    fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: ' Sara ' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'sara@yahia.test' } });
    fireEvent.click(await screen.findByLabelText('Cashier'));
    expect(screen.queryByLabelText('Owner')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]).toEqual([
      '/v1/admin/staff',
      { name: 'Sara', email: 'sara@yahia.test', phone: null, is_active: true, role_ids: [2] },
    ]);
  });

  it('shows a disabled-role hint instead of crashing when staff.roles.list is missing', async () => {
    renderDashboardPage(<StaffFormPage />, { permissions: [PERMISSIONS.STAFF.CREATE], route: '/staff/new', path: '/staff/new' });
    expect(await screen.findByText('You need the permission to list roles in order to assign them')).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/roles'))).toBe(false);
  });

  it('locks the email of an activated account and never sends it on update', async () => {
    put.mockResolvedValue(envelope(memberBody('active')));
    renderDashboardPage(<StaffFormPage />, {
      permissions: [PERMISSIONS.STAFF.UPDATE, PERMISSIONS.ROLES.LIST], route: '/staff/7/edit', path: '/staff/:id/edit',
    });
    const email = await screen.findByLabelText('Email address');
    await waitFor(() => expect(email).toHaveValue('sara@yahia.test'));
    expect(email).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Sara Ali' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const [, body] = put.mock.calls[0] as [string, Record<string, unknown>];
    expect(body).not.toHaveProperty('email');
    expect(body.role_ids).toEqual([2]);
  });

  it('keeps the email editable for a deactivated account that never accepted its invitation', async () => {
    put.mockResolvedValue(envelope(memberBody('inactive', false)));
    renderDashboardPage(<StaffFormPage />, {
      permissions: [PERMISSIONS.STAFF.UPDATE, PERMISSIONS.STAFF.VIEW], route: '/staff/8/edit', path: '/staff/:id/edit',
    });
    const email = await screen.findByLabelText('Email address');
    await waitFor(() => expect(email).toHaveValue('sara@yahia.test'));
    expect(email).toBeEnabled();
    fireEvent.change(email, { target: { value: 'new@yahia.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect((put.mock.calls[0] as [string, Record<string, unknown>])[1].email).toBe('new@yahia.test');
  });
});
