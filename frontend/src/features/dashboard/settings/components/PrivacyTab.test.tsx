import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import { resetActiveLocalesCache } from '@/hooks/useActiveLocales';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import SettingsPage from '../pages/SettingsPage';

const envelope = <T,>(data: T, pagination?: object) => ({ data: { status: true, code: 200, message: 'ok', data, pagination } });
const languages = [
  { code: 'ar', name: 'Arabic', native_name: 'العربية', direction: 'rtl', is_default: true },
  { code: 'en', name: 'English', native_name: 'English', direction: 'ltr', is_default: false },
];
const tr = (ar: string, en: string) => ({ ar, en });
const privacy = {
  consent_enabled: true,
  consent_text: tr('نستخدم ملفات تعريف', 'We use cookies'),
  accept_label: tr('موافق', 'Accept'),
  decline_label: tr('رفض', 'Decline'),
  policy_page: 'privacy-policy',
};
const pages = [{ id: 1, slug: 'privacy-policy', path: '/privacy', title: 'Privacy policy', is_published: true }];
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});
const PERMS = [PERMISSIONS.SETTINGS.PRIVACY_VIEW, PERMISSIONS.SETTINGS.PRIVACY_UPDATE, PERMISSIONS.CONTENT.PAGES_LIST];
const open = (permissions: string[] = PERMS) =>
  renderDashboardPage(<SettingsPage />, { permissions, route: '/admin/dashboard/settings/privacy', path: '/admin/dashboard/settings/:group' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('PrivacyTab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/content/pages')) return Promise.resolve(envelope(pages, { total: 1, per_page: 100, current_page: 1, last_page: 1 }));
      return Promise.resolve(envelope(privacy));
    });
    post.mockResolvedValue(envelope(privacy));
  });

  it('is_read_only_without_the_update_permission', async () => {
    open([PERMISSIONS.SETTINGS.PRIVACY_VIEW]);
    expect(await screen.findByDisplayValue('We use cookies')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('sends_the_banner_copy_switch_and_policy_page_as_json', async () => {
    open();
    await screen.findByDisplayValue('We use cookies');
    fireEvent.click(screen.getByRole('switch', { name: 'Show the consent banner' }));
    const policy = await screen.findByRole('combobox', { name: 'Policy page' });
    expect(policy).toHaveValue('privacy-policy');
    fireEvent.change(policy, { target: { value: '' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/v1/admin/settings/privacy');
    expect(body).toEqual({
      consent_enabled: false,
      consent_text: tr('نستخدم ملفات تعريف', 'We use cookies'),
      accept_label: tr('موافق', 'Accept'),
      decline_label: tr('رفض', 'Decline'),
      policy_page: null,
    });
  });

  it('shows_an_unpublished_policy_page_422_under_the_select', async () => {
    post.mockRejectedValue(validationError({ policy_page: ['The selected page is not published.'] }));
    open();
    await screen.findByDisplayValue('We use cookies');
    save();
    expect(await screen.findByText('The selected page is not published.')).toBeInTheDocument();
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
  });

  it('keeps_and_flags_a_policy_page_that_is_no_longer_published', async () => {
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/content/pages')) return Promise.resolve(envelope(pages, { total: 1, per_page: 100, current_page: 1, last_page: 1 }));
      return Promise.resolve(envelope({ ...privacy, policy_page: 'gone-page' }));
    });
    open();
    const policy = await screen.findByRole('combobox', { name: 'Policy page' });
    await waitFor(() => expect(policy).toHaveValue('gone-page'));
    expect(within(policy).getByRole('option', { name: 'gone-page (no longer available)' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/removed or unpublished/);
  });

  it('shows_a_disabled_select_while_loading_then_a_retry_after_a_failure', async () => {
    const gate: { fail?: () => void } = {};
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/content/pages')) {
        return new Promise((_, reject) => {
          gate.fail = () => reject({ isAxiosError: true, message: 'offline' });
        });
      }
      return Promise.resolve(envelope(privacy));
    });
    open();
    await screen.findByDisplayValue('We use cookies');
    const loading = screen.getByRole('combobox', { name: 'Policy page' });
    expect(loading).toBeDisabled();
    expect(loading).toHaveValue('privacy-policy');
    gate.fail?.();
    expect(await screen.findByText('The CMS page list could not be loaded. Type the page slug, or try again.')).toBeInTheDocument();
    expect(screen.getByLabelText('Page slug')).toHaveValue('privacy-policy');
    get.mockImplementation((url: string) => {
      if (url.endsWith('/content/pages')) return Promise.resolve(envelope(pages, { total: 1, per_page: 100, current_page: 1, last_page: 1 }));
      return Promise.resolve(envelope(url.endsWith('/system/languages') ? languages : privacy));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Policy page' })).not.toBeDisabled());
    expect(screen.getByRole('combobox', { name: 'Policy page' })).toHaveValue('privacy-policy');
  });

  it('tells_an_admin_without_the_page_list_permission_to_type_the_slug', async () => {
    open([PERMISSIONS.SETTINGS.PRIVACY_VIEW, PERMISSIONS.SETTINGS.PRIVACY_UPDATE]);
    expect(await screen.findByLabelText('Page slug')).toHaveValue('privacy-policy');
    expect(screen.getByText('The CMS page list is not available to you. Type the page slug instead.')).toBeInTheDocument();
  });
});
