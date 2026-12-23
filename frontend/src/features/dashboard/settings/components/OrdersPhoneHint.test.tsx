import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { resetActiveLocalesCache } from '@/hooks/useActiveLocales';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});

import SettingsPage from '../pages/SettingsPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const languages = [{ code: 'en', name: 'English', native_name: 'English', direction: 'ltr', is_default: true }];
const TABS = [
  ['messaging', PERMISSIONS.SETTINGS.MESSAGING_VIEW],
  ['contact', PERMISSIONS.SETTINGS.CONTACT_VIEW],
] as const;
const open = (group: string, permissions: string[]) =>
  renderDashboardPage(<SettingsPage />, {
    permissions, route: `/admin/dashboard/settings/${group}`, path: '/admin/dashboard/settings/:group',
  });

describe('OrdersPhoneHint', () => {
  beforeEach(() => {
    get.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => Promise.resolve(envelope(url.endsWith('/system/languages') ? languages : {})));
  });

  it.each(TABS)('%s: leads to the tab that holds the orders WhatsApp number', async (group, view) => {
    open(group, [view, PERMISSIONS.SETTINGS.PLATFORM_VIEW]);
    fireEvent.click(await screen.findByRole('link', { name: 'Change the WhatsApp number' }));
    expect(await screen.findByRole('textbox', { name: 'Orders WhatsApp number' })).toBeInTheDocument();
  });

  it.each(TABS)('%s: shows no link to an admin who cannot open that tab', async (group, view) => {
    open(group, [view]);
    await screen.findAllByRole('textbox');
    expect(screen.queryByRole('link', { name: 'Change the WhatsApp number' })).not.toBeInTheDocument();
  });
});
