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
const navigation = {
  header_links: {
    visible: true,
    items: [
      { label: tr('الرئيسية', 'Home'), type: 'route', value: '/', icon: 'home' },
      // a stored link whose CMS page was unpublished: the admin endpoint still returns it
      { label: tr('قديمة', 'Old page'), type: 'page', value: 'old-page', icon: null },
    ],
  },
  footer_columns: {
    visible: true,
    items: [
      { title: tr('روابط', 'Quick links'), links: [{ label: tr('مساعدة', 'Help'), type: 'url', value: 'https://help.example.org/faq', icon: null }] },
    ],
  },
};
const pages = [
  { id: 1, slug: 'privacy-policy', path: '/privacy', title: 'Privacy policy', is_published: true },
  { id: 2, slug: 'return-policy', path: '/returns', title: 'Return policy', is_published: true },
];
const categories = [{ id: 7, slug: 'vitamins', path: '/categories/vitamins', name: 'Vitamins', is_active: true }];
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});

const ALL = [
  PERMISSIONS.SETTINGS.NAVIGATION_VIEW, PERMISSIONS.SETTINGS.NAVIGATION_UPDATE,
  PERMISSIONS.CONTENT.PAGES_LIST, PERMISSIONS.CATALOG.CATEGORIES_LIST,
];
const open = (permissions: string[] = ALL) =>
  renderDashboardPage(<SettingsPage />, { permissions, route: '/admin/dashboard/settings/navigation', path: '/admin/dashboard/settings/:group' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));
const header = () => screen.getByRole('region', { name: 'Header menu' });
const headerRow = (n: number) => within(header()).getByRole('group', { name: `Header links ${n}` });
/** Waits for the stored menu and, when the admin may list them, for the page and category targets. */
const loaded = async (targets = true) => {
  const field = await screen.findByDisplayValue('Old page');
  if (targets) {
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'Return policy' }).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'Category: Vitamins' }).length).toBeGreaterThan(0));
  }
  return field;
};

describe('NavigationTab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/content/pages')) return Promise.resolve(envelope(pages, { total: 2, per_page: 100, current_page: 1, last_page: 1 }));
      if (url.endsWith('/catalog/categories')) return Promise.resolve(envelope(categories, { total: 1, per_page: 100, current_page: 1, last_page: 1 }));
      if (url.endsWith('/settings/navigation')) return Promise.resolve(envelope(navigation));
      return Promise.reject({ isAxiosError: true, message: 'offline' });
    });
    post.mockResolvedValue(envelope(navigation));
  });

  it('shows_the_menus_tab_only_with_the_navigation_view_permission', async () => {
    open([PERMISSIONS.SETTINGS.SEO_VIEW]);
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['SEO']);
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/settings/navigation'))).toBe(false);
  });

  it('is_read_only_without_the_update_permission', async () => {
    open([PERMISSIONS.SETTINGS.NAVIGATION_VIEW]);
    expect(await loaded(false)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('sends_both_menus_whole_as_json_including_a_dead_link', async () => {
    open();
    await loaded();
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/v1/admin/settings/navigation');
    expect(body).not.toBeInstanceOf(FormData);
    expect(body).toEqual({
      header_links: {
        visible: true,
        items: [
          { label: tr('الرئيسية', 'Home'), type: 'route', value: '/', icon: 'home' },
          { label: tr('قديمة', 'Old page'), type: 'page', value: 'old-page', icon: '' },
        ],
      },
      footer_columns: {
        visible: true,
        items: [{
          title: tr('روابط', 'Quick links'),
          links: [{ label: tr('مساعدة', 'Help'), type: 'url', value: 'https://help.example.org/faq', icon: '' }],
        }],
      },
    });
  });

  it('switching_the_link_type_swaps_the_value_input_and_clears_the_value', async () => {
    open();
    await loaded();
    const row = headerRow(1);
    // route: a select of store pages plus the active categories
    const route = within(row).getByRole('combobox', { name: 'Store page' });
    expect(route).toHaveValue('/');
    expect(within(route).getByRole('option', { name: 'Category: Vitamins' })).toHaveValue('/categories/vitamins');

    fireEvent.change(within(row).getByRole('combobox', { name: 'Link type' }), { target: { value: 'url' } });
    expect(within(row).queryByRole('combobox', { name: 'Store page' })).not.toBeInTheDocument();
    const address = within(row).getByLabelText('Address');
    expect(address).toHaveValue('');
    expect(within(row).getByText(/Only secure https:\/\/ addresses/)).toBeInTheDocument();

    fireEvent.change(within(row).getByRole('combobox', { name: 'Link type' }), { target: { value: 'page' } });
    const page = within(row).getByRole('combobox', { name: 'CMS page' });
    expect(within(page).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose…', 'Privacy policy', 'Return policy']);
    fireEvent.change(page, { target: { value: 'return-policy' } });

    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as { header_links: { items: Array<Record<string, unknown>> } };
    expect(body.header_links.items[0]).toEqual({ label: tr('الرئيسية', 'Home'), type: 'page', value: 'return-policy', icon: 'home' });
  });

  it('flags_a_non_https_address_inline', async () => {
    open();
    await loaded();
    const column = within(screen.getByRole('region', { name: 'Footer columns' })).getByRole('group', { name: 'Column links 1' });
    fireEvent.change(within(column).getByLabelText('Address'), { target: { value: 'javascript:alert(1)' } });
    expect(within(column).getByText('The address must start with https://')).toBeInTheDocument();
  });

  it('keeps_a_dead_page_link_and_says_it_is_no_longer_available', async () => {
    open();
    await loaded();
    const row = headerRow(2);
    const page = within(row).getByRole('combobox', { name: 'CMS page' });
    expect(page).toHaveValue('old-page');
    expect(within(page).getByRole('option', { name: 'old-page (no longer available)' })).toBeInTheDocument();
    expect(within(row).getByRole('status')).toHaveTextContent(/removed or unpublished/);
    expect(within(headerRow(1)).queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows_each_422_on_its_own_row_and_level_never_only_globally', async () => {
    post.mockRejectedValue(validationError({
      'header_links.items.1.value': ['The selected page is not published.'],
      'header_links.items.0.label.ar': ['The Arabic label is required.'],
      'footer_columns.items.0.links.0.value': ['Only https links are allowed.'],
      'footer_columns.items': ['Too many columns.'],
    }));
    open();
    await loaded();
    save();
    expect(await within(headerRow(2)).findByText('The selected page is not published.')).toBeInTheDocument();
    expect(within(headerRow(1)).queryByText('The selected page is not published.')).not.toBeInTheDocument();
    expect(within(headerRow(1)).getByText('The Arabic label is required.')).toBeInTheDocument();
    const footer = screen.getByRole('region', { name: 'Footer columns' });
    expect(within(within(footer).getByRole('group', { name: 'Column links 1' })).getByText('Only https links are allowed.')).toBeInTheDocument();
    expect(within(footer).getByText('Too many columns.')).toBeInTheDocument();
    // every key is rendered in place, so no generic alert repeats them
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
  });

  it('falls_back_to_the_generic_alert_for_a_key_it_cannot_place', async () => {
    post.mockRejectedValue(validationError({ 'header_links.unknown': ['Something odd.'] }));
    open();
    await loaded();
    save();
    expect(await screen.findByText('The given data was invalid.')).toBeInTheDocument();
  });

  it('reorders_links_with_the_move_buttons', async () => {
    open();
    await loaded();
    fireEvent.click(within(headerRow(2)).getByRole('button', { name: 'Move up: Header links 2' }));
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as { header_links: { items: Array<{ value: string }> } };
    expect(body.header_links.items.map((item) => item.value)).toEqual(['old-page', '/']);
  });

  it('adds_a_footer_column_with_a_link_and_hides_the_header_menu', async () => {
    open();
    await loaded();
    fireEvent.click(screen.getByRole('switch', { name: 'Show the header menu' }));
    const footer = screen.getByRole('region', { name: 'Footer columns' });
    fireEvent.click(within(footer).getByRole('button', { name: 'Add: Columns' }));
    const column = within(footer).getByRole('group', { name: 'Columns 2' });
    fireEvent.change(within(column).getByLabelText('Column title (English)'), { target: { value: ' Support ' } });
    fireEvent.click(within(column).getByRole('button', { name: 'Add: Column links' }));
    const link = within(column).getByRole('group', { name: 'Column links 1' });
    fireEvent.change(within(link).getByLabelText('Label (English)'), { target: { value: 'FAQ' } });
    fireEvent.change(within(link).getByRole('combobox', { name: 'Store page' }), { target: { value: '/faq' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as {
      header_links: { visible: boolean };
      footer_columns: { items: Array<{ title: Record<string, string>; links: Array<Record<string, unknown>> }> };
    };
    expect(body.header_links.visible).toBe(false);
    expect(body.footer_columns.items[1]).toEqual({
      title: tr('', 'Support'),
      links: [{ label: tr('', 'FAQ'), type: 'route', value: '/faq', icon: '' }],
    });
  });

  it('lets_the_admin_type_a_page_slug_when_the_page_list_is_not_allowed', async () => {
    open([PERMISSIONS.SETTINGS.NAVIGATION_VIEW, PERMISSIONS.SETTINGS.NAVIGATION_UPDATE]);
    await loaded(false);
    const row = headerRow(2);
    expect(within(row).getByLabelText('Page slug')).toHaveValue('old-page');
    // said once for the whole editor (F-3), not inside every row
    expect(screen.getAllByText('The CMS page list is not available to you. Type the page slug instead.')).toHaveLength(1);
    expect(within(row).queryByText('The CMS page list is not available to you. Type the page slug instead.')).toBeNull();
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/content/pages'))).toBe(false);
  });

  it('shows_a_disabled_select_with_the_stored_slug_while_the_pages_load', async () => {
    const pending = new Promise(() => undefined);
    const base = get.getMockImplementation();
    get.mockImplementation((url: string) => (url.endsWith('/content/pages') ? pending : base?.(url)));
    open();
    await loaded(false);
    const select = within(headerRow(2)).getByRole('combobox', { name: 'CMS page' });
    expect(select).toBeDisabled();
    expect(select).toHaveValue('old-page');
    expect(within(headerRow(2)).queryByLabelText('Page slug')).not.toBeInTheDocument();
    expect(within(headerRow(2)).queryByRole('status')).not.toBeInTheDocument();
  });

  it('says_the_page_list_failed_and_retries_it', async () => {
    const base = get.getMockImplementation();
    let fail = true;
    get.mockImplementation((url: string) => {
      if (url.endsWith('/content/pages') && fail) return Promise.reject({ isAxiosError: true, message: 'offline' });
      return base?.(url);
    });
    open();
    await loaded(false);
    const row = headerRow(2);
    expect(await screen.findAllByText('The CMS page list could not be loaded. Type the page slug, or try again.')).toHaveLength(1);
    expect(within(row).getByLabelText('Page slug')).toHaveValue('old-page');
    fail = false;
    expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await within(headerRow(2)).findByRole('combobox', { name: 'CMS page' })).toHaveValue('old-page');
    expect(within(headerRow(2)).getByRole('status')).toHaveTextContent(/removed or unpublished/);
  });

  it('keeps_the_page_list_retry_usable_for_a_read_only_admin', async () => {
    const base = get.getMockImplementation();
    let fail = true;
    get.mockImplementation((url: string) => {
      if (url.endsWith('/content/pages') && fail) return Promise.reject({ isAxiosError: true, message: 'offline' });
      return base?.(url);
    });
    open([PERMISSIONS.SETTINGS.NAVIGATION_VIEW, PERMISSIONS.CONTENT.PAGES_LIST, PERMISSIONS.CATALOG.CATEGORIES_LIST]);
    await loaded(false);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    // The notice sits outside the read-only (disabled) fieldset, so its own action still works.
    expect(retry).toBeEnabled();
    expect(within(headerRow(2)).getByLabelText('Page slug')).toBeDisabled();
    fail = false;
    fireEvent.click(retry);
    expect(await within(headerRow(2)).findByRole('combobox', { name: 'CMS page' })).toHaveValue('old-page');
  });

  it('keeps_the_slug_input_and_flags_nothing_when_the_page_list_is_incomplete', async () => {
    const base = get.getMockImplementation();
    get.mockImplementation((url: string) => (url.endsWith('/content/pages')
      ? Promise.resolve(envelope(pages, { total: 150, per_page: 100, current_page: 1, last_page: 2 }))
      : base?.(url)));
    open();
    await loaded(false);
    const row = headerRow(2);
    expect(await screen.findAllByText('There are too many CMS pages to list here. Type the page slug.')).toHaveLength(1);
    expect(within(row).getByLabelText('Page slug')).toHaveValue('old-page');
    expect(within(row).queryByRole('status')).not.toBeInTheDocument();
  });

  it('drops_row_errors_once_a_row_moves_and_keeps_the_generic_alert', async () => {
    post.mockRejectedValue(validationError({ 'header_links.items.1.value': ['The selected page is not published.'] }));
    open();
    await loaded();
    save();
    expect(await within(headerRow(2)).findByText('The selected page is not published.')).toBeInTheDocument();
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
    fireEvent.click(within(headerRow(2)).getByRole('button', { name: 'Move up: Header links 2' }));
    expect(screen.queryByText('The selected page is not published.')).not.toBeInTheDocument();
    expect(screen.getByText('The given data was invalid.')).toBeInTheDocument();
  });

  it('shows_a_footer_column_title_422_on_that_column', async () => {
    post.mockRejectedValue(validationError({ 'footer_columns.items.0.title.en': ['The column title is too long.'] }));
    open();
    await loaded();
    save();
    const column = within(screen.getByRole('region', { name: 'Footer columns' })).getByRole('group', { name: 'Columns 1' });
    expect(await within(column).findByText('The column title is too long.')).toBeInTheDocument();
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
  });
});
