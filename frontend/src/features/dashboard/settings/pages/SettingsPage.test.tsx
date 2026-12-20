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

import SettingsPage from './SettingsPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const languages = [
  { code: 'ar', name: 'Arabic', native_name: 'العربية', direction: 'rtl', is_default: true },
  { code: 'en', name: 'English', native_name: 'English', direction: 'ltr', is_default: false },
];
const colorSet = { primary: '#C8262E', primaryContainer: '#A91F27', secondary: '#173E73', secondaryContainer: '#24558F', background: '#F8FAFC', surface: '#FFFFFF', onBackground: '#172033', onSurface: '#172033', error: '#DC2626' };
const identity = {
  brand_name: { ar: 'صيدلية يحيى', en: 'Yahia Pharmacy' }, short_description: {},
  logo_light: null, logo_light_url: null, logo_dark: null, logo_dark_url: null, favicon: null, favicon_url: null,
  colors: { light: colorSet, dark: colorSet }, font: 'cairo', roundness: '0.75rem',
};
const contact = {
  phones: ['01012345678'], email: 'hi@yahia.test', address: {}, map_url: null, working_hours: {},
  social: { facebook: 'https://facebook.com/y' },
};
const announcement = { enabled: true, items: [{ ar: 'عرض', en: 'Offer' }] };

const platform = {
  orders_whatsapp_phone: null, default_delivery_fee: '0.00', min_order_amount: '0.00',
  currency_label: { ar: 'ج.م', en: 'EGP' }, orders_enabled: false, orders_disabled_message: {},
};

const bodies: Record<string, unknown> = { identity, contact, announcement, platform };
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});

const open = (group: string, permissions: string[], extra: { refreshSettings?: () => Promise<void> } = {}) =>
  renderDashboardPage(<SettingsPage />, {
    permissions, route: `/admin/dashboard/settings/${group}`, path: '/admin/dashboard/settings/:group', ...extra,
  });

describe('SettingsPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      const group = url.split('/').pop() ?? '';
      return bodies[group] ? Promise.resolve(envelope(bodies[group])) : Promise.reject({ isAxiosError: true, message: 'offline' });
    });
  });

  it('shows_tabs_only_for_groups_the_admin_can_view', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW]);
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Identity', 'Announcement']);
    expect(screen.queryByRole('tab', { name: 'Contact' })).not.toBeInTheDocument();
  });

  it('redirects_to_the_first_viewable_group_when_the_requested_one_is_not_allowed', async () => {
    open('contact', [PERMISSIONS.SETTINGS.IDENTITY_VIEW]);
    expect(await screen.findByLabelText('Brand name (English)')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/settings/contact'))).toBe(false);
  });

  it('sends_a_user_without_any_settings_view_permission_away', async () => {
    open('identity', []);
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
  });

  it('is_read_only_without_the_update_permission', async () => {
    open('contact', [PERMISSIONS.SETTINGS.CONTACT_VIEW]);
    expect(await screen.findByDisplayValue('hi@yahia.test')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByText(/do not have permission to change them/)).toBeInTheDocument();
  });

  it('saves_contact_as_json_with_cleaned_phones_and_refreshes_the_storefront', async () => {
    post.mockResolvedValue(envelope(contact));
    const refreshSettings = vi.fn().mockResolvedValue(undefined);
    open('contact', [PERMISSIONS.SETTINGS.CONTACT_VIEW, PERMISSIONS.SETTINGS.CONTACT_UPDATE], { refreshSettings });
    fireEvent.click(await screen.findByRole('button', { name: 'Add phone number' }));
    fireEvent.change(screen.getByLabelText('Phone 2'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('E-mail address'), { target: { value: ' new@yahia.test ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/v1/admin/settings/contact');
    expect(body).not.toBeInstanceOf(FormData);
    expect(body).toMatchObject({ phones: ['01012345678'], email: 'new@yahia.test', map_url: '' });
    expect(body.social).toMatchObject({ facebook: 'https://facebook.com/y', x: '' });
    expect(body.address).toEqual({ ar: '', en: '' });
    await waitFor(() => expect(refreshSettings).toHaveBeenCalledTimes(1));
  });

  it('shows_the_orders_enabled_422_under_the_switch_and_does_not_report_success', async () => {
    post.mockRejectedValue(validationError({ orders_enabled: ['Online orders cannot be enabled without an orders WhatsApp number.'] }));
    const refreshSettings = vi.fn().mockResolvedValue(undefined);
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE], { refreshSettings });
    fireEvent.click(await screen.findByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const alert = await screen.findByText('Online orders cannot be enabled without an orders WhatsApp number.');
    expect(alert).toHaveAttribute('role', 'alert');
    // Described by its description and the error (in that order).
    expect(screen.getByRole('switch', { name: 'Accept orders' }).getAttribute('aria-describedby')?.split(' ')).toContain(alert.id);
    expect(refreshSettings).not.toHaveBeenCalled();
  });

  it('saves_identity_as_multipart_with_translations_colors_and_image_removal', async () => {
    post.mockResolvedValue(envelope(identity));
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    fireEvent.change(await screen.findByLabelText('Brand name (English)'), { target: { value: ' Yahia Care ' } });
    fireEvent.change(screen.getByLabelText('Primary (Light mode)'), { target: { value: '#112233' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(body).toBeInstanceOf(FormData);
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
    expect(body.get('brand_name[ar]')).toBe('صيدلية يحيى');
    expect(body.get('brand_name[en]')).toBe('Yahia Care');
    expect(body.get('colors[light][primary]')).toBe('#112233');
    expect(body.get('colors[dark][primary]')).toBe('#C8262E');
    expect(body.get('font')).toBe('cairo');
    expect(body.has('logo_light')).toBe(false);
    expect(body.has('logo_light_remove')).toBe(false);
  });

  it('uploads_a_picked_image_and_flags_a_removal', async () => {
    post.mockResolvedValue(envelope(identity));
    bodies.identity = { ...identity, favicon: 'settings/f.png', favicon_url: 'https://cdn.test/f.png' };
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    const logo = await screen.findByTestId('image-input-Logo (light mode)');
    const file = new File(['x'], 'logo.png', { type: 'image/png' });
    fireEvent.change(logo, { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Favicon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const body = post.mock.calls[0][1] as FormData;
    expect((body.get('logo_light') as File).name).toBe('logo.png');
    expect(body.get('favicon_remove')).toBe('1');
    bodies.identity = identity;
  });

  it('rejects_svg_and_oversized_images_before_any_request', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    const logo = await screen.findByTestId('image-input-Logo (light mode)');
    fireEvent.change(logo, { target: { files: [new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })] } });
    expect(await screen.findByText('Use a PNG, JPG, WebP or ICO image (not SVG).')).toBeInTheDocument();
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    fireEvent.change(logo, { target: { files: [big] } });
    expect(await screen.findByText('The image must be 2 MB or smaller.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows_server_field_errors_next_to_each_field_and_keeps_the_form', async () => {
    post.mockRejectedValue(validationError({
      'brand_name.ar': ['Arabic name is required'],
      'colors.light.primary': ['Primary must be a hex color'],
    }));
    const refreshSettings = vi.fn();
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE], { refreshSettings });
    fireEvent.change(await screen.findByLabelText('Primary (Light mode)'), { target: { value: '#zzz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Arabic name is required')).toBeInTheDocument();
    expect(screen.getByText('Primary must be a hex color')).toBeInTheDocument();
    // only the per-field error is an alert; there is no generic banner
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['Primary must be a hex color']);
    expect(screen.getByLabelText('Primary (Light mode)')).toHaveValue('#zzz');
    expect(refreshSettings).not.toHaveBeenCalled();
  });

  it('shows_a_live_swatch_for_a_valid_color', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    fireEvent.change(await screen.findByLabelText('Primary (Dark mode)'), { target: { value: '#123456' } });
    expect(screen.getByTestId('swatch-primary-dark')).toHaveStyle({ backgroundColor: 'rgb(18, 52, 86)' });
  });

  it('adds_and_removes_announcement_items_and_sends_enabled', async () => {
    post.mockResolvedValue(envelope(announcement));
    open('announcement', [PERMISSIONS.SETTINGS.ANNOUNCEMENT_VIEW, PERMISSIONS.SETTINGS.ANNOUNCEMENT_UPDATE]);
    fireEvent.click(await screen.findByRole('button', { name: 'Add message' }));
    fireEvent.change(screen.getByLabelText('Message 2 (English)'), { target: { value: 'Second' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove message 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toEqual({ enabled: true, items: [{ ar: '', en: 'Second' }] });
  });

  it('shows_each_hex_value_in_full', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW]);
    const input = await screen.findByLabelText('Primary (Light mode)');
    expect(input).toHaveValue('#C8262E');
    expect(input).toHaveAttribute('dir', 'ltr');
    expect(input).toHaveClass('w-28');
    expect(screen.getByLabelText('Primary container (Dark mode)')).toHaveValue('#A91F27');
  });

  it('switches_tabs_without_a_prompt_when_nothing_changed', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.CONTACT_VIEW]);
    await screen.findByLabelText('Brand name (English)');
    fireEvent.click(screen.getByRole('tab', { name: 'Contact' }));
    expect(await screen.findByLabelText('E-mail address')).toBeInTheDocument();
    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
  });

  it('asks_before_discarding_edits_when_switching_tabs', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.CONTACT_VIEW]);
    fireEvent.change(await screen.findByLabelText('Brand name (English)'), { target: { value: 'Edited' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Contact' }));
    expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay here' }));
    expect(screen.getByLabelText('Brand name (English)')).toHaveValue('Edited');
    expect(screen.queryByLabelText('E-mail address')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Contact' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard and leave' }));
    expect(await screen.findByLabelText('E-mail address')).toBeInTheDocument();
  });
});
