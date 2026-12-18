import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { StaffMember } from '../api/staff.types';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import StaffPage from './StaffPage';

const member = (over: Partial<StaffMember> = {}): StaffMember => ({
  id: 2,
  name: 'Sara Ali',
  email: 'sara@yahia.test',
  phone: null,
  avatar_url: null,
  locale: 'ar',
  is_active: true,
  is_super_admin: false,
  email_locked: true,
  status: 'active',
  status_label: 'Active',
  roles: [{ id: 5, display_name: 'Cashier' }],
  last_login_at: null,
  created_at: null,
  deleted_at: null,
  ...over,
});

const page = (rows: StaffMember[]) => ({
  data: {
    status: true, code: 200, message: '', data: rows,
    pagination: { total: rows.length, per_page: 15, current_page: 1, last_page: 1 },
  },
});
const apiFailure = (status: number, message: string) => ({
  isAxiosError: true, message, response: { status, data: { status: false, code: status === 403 ? 'FORBIDDEN' : 'SERVER_ERROR', message } },
});

const ALL = Object.values(PERMISSIONS.STAFF);
const render = (permissions: string[] = ALL, superAdmin = false) =>
  renderDashboardPage(<StaffPage />, { permissions, superAdmin });

/** staff list → rows; roles list → empty (the role filter is not under test here). */
const routeGets = (rows: StaffMember[]) =>
  get.mockImplementation((url: string) => Promise.resolve(url.endsWith('/staff') ? page(rows) : page([])));

describe('StaffPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    del.mockReset();
  });

  it('renders the rows with their status label and roles', async () => {
    routeGets([member(), member({ id: 3, name: 'Omar', email: 'omar@yahia.test', status: 'invited', status_label: 'Invited', roles: [] })]);
    render();
    expect(await screen.findByText('Sara Ali')).toBeInTheDocument();
    expect(screen.getByText('Cashier')).toBeInTheDocument();
    expect(screen.getByText('Invited')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New staff member' })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    routeGets([]);
    render();
    expect(await screen.findByText('No staff members yet')).toBeInTheDocument();
  });

  it('shows a retry on a server error and reloads', async () => {
    get.mockRejectedValueOnce(apiFailure(500, 'boom'));
    routeGets([member()]);
    render();
    expect(await screen.findByText('Could not load the staff list')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Sara Ali')).toBeInTheDocument();
  });

  it('shows the permission message on a 403 without a retry', async () => {
    get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    render();
    expect(await screen.findByText('You do not have permission to view staff members')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('the trash tab queries status=trashed and offers restore and force delete only there', async () => {
    routeGets([member()]);
    render();
    await screen.findByText('Sara Ali');
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
    routeGets([member({ deleted_at: '2026-01-01T00:00:00Z' })]);
    fireEvent.click(screen.getByRole('tab', { name: 'Trashed' }));
    expect(await screen.findByRole('button', { name: 'Restore' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    const staffCalls = get.mock.calls.filter(([url]) => String(url).endsWith('/staff'));
    expect(staffCalls.at(-1)?.[1]).toMatchObject({ params: { status: 'trashed', page: 1 } });
  });

  it('asks for confirmation before deleting', async () => {
    routeGets([member()]);
    del.mockResolvedValue({ data: { status: true, code: 200, message: 'ok', data: [] } });
    render();
    await screen.findByText('Sara Ali');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(del).not.toHaveBeenCalled();
    const dialogButton = await screen.findAllByRole('button', { name: 'Delete' });
    fireEvent.click(dialogButton.at(-1) as HTMLElement);
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/admin/staff/2'));
  });

  it('hides create and row actions without the matching permissions', async () => {
    routeGets([member()]);
    render([PERMISSIONS.STAFF.LIST]);
    await screen.findByText('Sara Ali');
    expect(screen.queryByRole('link', { name: 'New staff member' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('hides Edit when the viewer can update but not view', async () => {
    routeGets([member()]);
    render([PERMISSIONS.STAFF.LIST, PERMISSIONS.STAFF.UPDATE]);
    await screen.findByText('Sara Ali');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('locks super-admin rows for a non-super viewer and never offers delete on the own row', async () => {
    routeGets([member({ id: 9, name: 'Boss', is_super_admin: true }), member({ id: 1, name: 'Me myself' })]);
    render();
    const bossRow = (await screen.findByText('Boss')).closest('tr') as HTMLElement;
    expect(within(bossRow).getByText('Protected')).toBeInTheDocument();
    expect(within(bossRow).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    const selfRow = screen.getByText('Me myself').closest('tr') as HTMLElement;
    expect(within(selfRow).getByRole('link', { name: 'Edit' })).toBeInTheDocument();
    expect(within(selfRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
