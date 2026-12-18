import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@/config/permissions';
import { DASHBOARD_NAV_ITEMS } from './dashboard.routes';

describe('DASHBOARD_NAV_ITEMS', () => {
  it('gates the staff and roles entries by their list permissions', () => {
    const byPath = Object.fromEntries(DASHBOARD_NAV_ITEMS.map((i) => [i.path, i.permission]));
    expect(byPath['/admin/dashboard/staff']).toBe(PERMISSIONS.STAFF.LIST);
    expect(byPath['/admin/dashboard/roles']).toBe(PERMISSIONS.ROLES.LIST);
  });
});
