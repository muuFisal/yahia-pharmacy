import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { Role } from '../api/roles.types';

const { get, del } = vi.hoisted(() => ({ get: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, delete: del, post: vi.fn(), put: vi.fn() } };
});

import RolesPage from './RolesPage';

const role = (over: Partial<Role> = {}): Role => ({
  id: 4,
  name: 'cashier',
  display_name: 'Cashier',
  description: 'Handles orders',
  translations: { display_name: { ar: 'كاشير', en: 'Cashier' }, description: { ar: '', en: 'Handles orders' } },
  is_system: false,
  is_super_admin: false,
  admins_count: 2,
  permission_names: ['staff.staff.list', 'staff.staff.view'],
  created_at: null,
  deleted_at: null,
  ...over,
});

const page = (rows: Role[]) => ({
  data: { status: true, code: 200, message: '', data: rows, pagination: { total: rows.length, per_page: 15, current_page: 1, last_page: 1 } },
});

const render = (permissions: string[] = Object.values(PERMISSIONS.ROLES)) =>
  renderDashboardPage(<RolesPage />, { permissions });

describe('RolesPage', () => {
  beforeEach(() => {
    get.mockReset();
    del.mockReset();
  });

  it('renders roles, locks system roles and counts permissions', async () => {
    get.mockResolvedValue(page([role(), role({ id: 1, name: 'super-admin', display_name: 'Super admin', is_system: true, is_super_admin: true })]));
    render();
    const row = (await screen.findByText('Cashier')).closest('tr') as HTMLElement;
    expect(within(row).getByText('2 permissions')).toBeInTheDocument();
    const systemRow = screen.getByText('Super admin').closest('tr') as HTMLElement;
    expect(within(systemRow).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(within(systemRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows empty and 403 states', async () => {
    get.mockResolvedValueOnce(page([]));
    const { unmount } = render();
    expect(await screen.findByText('No roles yet')).toBeInTheDocument();
    unmount();
    get.mockRejectedValue({ isAxiosError: true, message: 'x', response: { status: 403, data: { status: false, code: 'FORBIDDEN', message: 'no' } } });
    render();
    expect(await screen.findByText('You do not have permission to view roles')).toBeInTheDocument();
  });

  it('confirms before deleting and surfaces a server refusal as a toast', async () => {
    get.mockResolvedValue(page([role()]));
    del.mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'This role is assigned to staff', errors: { role: ['This role is assigned to staff'] } } },
    });
    render();
    await screen.findByText('Cashier');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(del).not.toHaveBeenCalled();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Delete' })).at(-1) as HTMLElement);
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/admin/roles/4'));
    expect(await screen.findByText('This role is assigned to staff')).toBeInTheDocument();
  });

  it('hides Edit when the viewer can update but not view', async () => {
    get.mockResolvedValue(page([role()]));
    render([PERMISSIONS.ROLES.LIST, PERMISSIONS.ROLES.UPDATE]);
    await screen.findByText('Cashier');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('hides the create link without staff.roles.create', async () => {
    get.mockResolvedValue(page([role()]));
    render([PERMISSIONS.ROLES.LIST]);
    await screen.findByText('Cashier');
    expect(screen.queryByRole('link', { name: 'New role' })).not.toBeInTheDocument();
  });
});
