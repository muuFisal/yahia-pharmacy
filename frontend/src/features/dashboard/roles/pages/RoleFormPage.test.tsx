import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { resetActiveLocalesCache } from '@/hooks/useActiveLocales';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import RoleFormPage from './RoleFormPage';

const groups = [
  { group: 'staff', group_label: 'Staff', permissions: [{ name: 'staff.staff.list', label: 'View list' }, { name: 'staff.staff.view', label: 'View details' }] },
  { group: 'settings', group_label: 'Settings', permissions: [{ name: 'settings.seo.view', label: 'View SEO' }] },
];

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });

describe('RoleFormPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    // languages endpoint is unreachable -> built-in ar + en; permissions endpoint answers.
    get.mockImplementation((url: string) =>
      url.endsWith('/permissions') ? Promise.resolve(envelope(groups)) : Promise.reject({ isAxiosError: true, message: 'offline' }),
    );
  });

  it('sends display_name and description as full locale maps plus permission_names', async () => {
    post.mockResolvedValue(envelope({ id: 9 }));
    renderDashboardPage(<RoleFormPage />, { permissions: [PERMISSIONS.ROLES.CREATE], superAdmin: true, route: '/roles/new', path: '/roles/new' });
    fireEvent.change(await screen.findByLabelText('Name (English)'), { target: { value: 'Cashier' } });
    fireEvent.click(await screen.findByLabelText('Select all in Staff'));
    fireEvent.click(screen.getByLabelText('View SEO'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/v1/admin/roles');
    expect(body.display_name).toEqual({ ar: '', en: 'Cashier' });
    expect(body.description).toEqual({ ar: '', en: '' });
    expect([...(body.permission_names as string[])].sort()).toEqual(['settings.seo.view', 'staff.staff.list', 'staff.staff.view']);
  });

  it('select all in a group toggles every permission of that group', async () => {
    renderDashboardPage(<RoleFormPage />, { permissions: [PERMISSIONS.ROLES.CREATE], superAdmin: true, route: '/roles/new', path: '/roles/new' });
    const all = await screen.findByLabelText('Select all in Staff');
    fireEvent.click(all);
    expect(screen.getByLabelText('View list')).toBeChecked();
    expect(screen.getByLabelText('View details')).toBeChecked();
    expect(screen.getByLabelText('View SEO')).not.toBeChecked();
    fireEvent.click(all);
    expect(screen.getByLabelText('View list')).not.toBeChecked();
  });

  it('shows per-language field errors from a 422', async () => {
    post.mockRejectedValue({
      isAxiosError: true, message: 'x',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: { 'display_name.ar': ['Arabic name is required'] } } },
    });
    renderDashboardPage(<RoleFormPage />, { permissions: [PERMISSIONS.ROLES.CREATE], superAdmin: true, route: '/roles/new', path: '/roles/new' });
    await screen.findByLabelText('Name (English)');
    fireEvent.click(await screen.findByLabelText('View SEO'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Arabic name is required')).toBeInTheDocument();
  });

  it('blocks submit client-side until at least one permission is chosen', async () => {
    renderDashboardPage(<RoleFormPage />, { permissions: [PERMISSIONS.ROLES.CREATE], superAdmin: true, route: '/roles/new', path: '/roles/new' });
    await screen.findByLabelText('View SEO');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Select at least one permission')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('disables permissions a non-super viewer does not hold', async () => {
    renderDashboardPage(<RoleFormPage />, {
      permissions: [PERMISSIONS.ROLES.CREATE, 'staff.staff.list'], route: '/roles/new', path: '/roles/new',
    });
    expect(await screen.findByLabelText('View list')).toBeEnabled();
    expect(screen.getByLabelText('View details')).toBeDisabled();
    expect(screen.getByLabelText('View SEO')).toBeDisabled();
    expect(screen.getByLabelText('View SEO').closest('label')).toHaveAttribute('title', 'You do not hold this permission, so you cannot grant it');
  });

  it('a read-only role shows the notice and cannot be saved', async () => {
    get.mockImplementation((url: string) => {
      if (url.endsWith('/permissions')) return Promise.resolve(envelope(groups));
      if (url.endsWith('/roles/1')) {
        return Promise.resolve(envelope({
          id: 1, name: 'super-admin', display_name: 'Super admin', description: null,
          translations: { display_name: { ar: 'مدير', en: 'Super admin' }, description: {} },
          is_system: true, is_super_admin: true, admins_count: 1, permission_names: ['staff.staff.list'], created_at: null, deleted_at: null,
        }));
      }
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
    renderDashboardPage(<RoleFormPage />, {
      permissions: [PERMISSIONS.ROLES.UPDATE, PERMISSIONS.ROLES.VIEW], superAdmin: true, route: '/roles/1/edit', path: '/roles/:id/edit',
    });
    expect(await screen.findByText('System roles cannot be edited')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('explains up front that a role holding permissions the viewer lacks cannot be saved by them', async () => {
    get.mockImplementation((url: string) => {
      if (url.endsWith('/permissions')) return Promise.resolve(envelope(groups));
      if (url.endsWith('/roles/2')) {
        return Promise.resolve(envelope({
          id: 2, name: 'editor', display_name: 'Editor', description: null,
          translations: { display_name: { ar: 'محرر', en: 'Editor' }, description: {} },
          is_system: false, is_super_admin: false, admins_count: 1,
          permission_names: ['staff.staff.list', 'settings.seo.view', 'staff.staff.view'], created_at: null, deleted_at: null,
        }));
      }
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
    const refreshPermissions = vi.fn(async () => {});
    renderDashboardPage(<RoleFormPage />, {
      permissions: [PERMISSIONS.ROLES.UPDATE, PERMISSIONS.ROLES.VIEW, 'staff.staff.list'], route: '/roles/2/edit', path: '/roles/:id/edit',
      refreshPermissions,
    });
    // canGrant must not rely on permissions loaded when the dashboard opened.
    expect(refreshPermissions).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('This role includes 2 permissions you do not hold. Only a super admin can save changes to it.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
