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

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const languages = [
  { code: 'ar', name: 'Arabic', native_name: 'العربية', direction: 'rtl', is_default: true },
  { code: 'en', name: 'English', native_name: 'English', direction: 'ltr', is_default: false },
];
const tr = (ar: string, en: string) => ({ ar, en });
const colorSet = { primary: '#475569' };
const identity = {
  brand_name: tr('صيدلية', 'Pharmacy'), short_description: {}, tagline: {},
  footer_credit: tr('فريق التطوير', 'Dev team'),
  logo_light: null, logo_light_url: null, logo_dark: null, logo_dark_url: null,
  logo_icon: 'settings/icon.png', logo_icon_url: 'http://x.test/storage/settings/icon.png',
  favicon: null, favicon_url: null,
  colors: { light: colorSet, dark: colorSet }, font: 'cairo', roundness: null,
};
const contact = {
  phones: [], email: null, address: {}, map_url: null, working_hours: {}, social: {},
  page_title: tr('تواصل معنا', 'Contact us'), page_subtitle: {}, whatsapp_card_title: tr('واتساب', 'WhatsApp'), whatsapp_card_subtitle: [],
};
const platform = {
  orders_whatsapp_phone: null, default_delivery_fee: '0.00', min_order_amount: '0.00',
  currency_label: tr('ج', 'C'), orders_enabled: false, orders_disabled_message: {},
  currency_code: 'EGP', business_timezone: 'Africa/Cairo',
  delivery_note: tr('التوصيل', 'Delivery'), estimate_note: {}, stock_label: tr('متوفر', 'In stock'),
};
const bodies: Record<string, unknown> = { identity, contact, platform };
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});
const open = (group: string, permissions: string[]) =>
  renderDashboardPage(<SettingsPage />, { permissions, route: `/admin/dashboard/settings/${group}`, path: '/admin/dashboard/settings/:group' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('business settings additions', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      return Promise.resolve(envelope(bodies[url.split('/').pop() ?? '']));
    });
    post.mockImplementation((url: string) => Promise.resolve(envelope(bodies[url.split('/').pop() ?? ''])));
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('identity_sends_the_footer_credit_and_uploads_a_logo_icon', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    fireEvent.change(await screen.findByLabelText('Footer credit (English)'), { target: { value: ' Built in house ' } });
    expect(screen.getByTestId('image-input-Logo (dark mode)')).toBeInTheDocument();
    // The logo icon doubles as the iOS home-screen icon, which only a PNG can be.
    expect(screen.getByText('PNG, square, at least 180px.')).toBeInTheDocument();
    const file = new File(['x'], 'mark.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('image-input-Logo icon (compact mark)'), { target: { files: [file] } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as FormData;
    expect(body.get('footer_credit[ar]')).toBe('فريق التطوير');
    expect(body.get('footer_credit[en]')).toBe('Built in house');
    expect((body.get('logo_icon') as File).name).toBe('mark.png');
  });

  it('identity_warns_non_blocking_when_text_on_surface_contrast_is_below_4_5', async () => {
    open('identity', [PERMISSIONS.SETTINGS.IDENTITY_VIEW, PERMISSIONS.SETTINGS.IDENTITY_UPDATE]);
    await screen.findByLabelText('Footer credit (English)');
    const warning = 'Text on surface vs Surface (Light mode): contrast 1.16:1. Aim for at least 4.5:1 so text stays readable.';
    fireEvent.change(screen.getByLabelText('Surface (Light mode)'), { target: { value: '#FFFFFF' } });
    fireEvent.change(screen.getByLabelText('Text on surface (Light mode)'), { target: { value: '#EEEEEE' } });
    expect(screen.getByText(warning)).toHaveAttribute('role', 'status');
    fireEvent.change(screen.getByLabelText('Text on surface (Light mode)'), { target: { value: '#172033' } });
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
    // Non-blocking: the save still goes out with the admin's colours.
    fireEvent.change(screen.getByLabelText('Text on surface (Light mode)'), { target: { value: '#EEEEEE' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it('contact_sends_the_contact_page_copy', async () => {
    open('contact', [PERMISSIONS.SETTINGS.CONTACT_VIEW, PERMISSIONS.SETTINGS.CONTACT_UPDATE]);
    const section = await screen.findByRole('region', { name: 'Contact page' });
    expect(within(section).getByLabelText('Page title (English)')).toHaveValue('Contact us');
    fireEvent.change(within(section).getByLabelText('WhatsApp card subtitle (English)'), { target: { value: 'Fast replies' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(body).toMatchObject({
      page_title: tr('تواصل معنا', 'Contact us'),
      page_subtitle: tr('', ''),
      whatsapp_card_title: tr('واتساب', 'WhatsApp'),
      whatsapp_card_subtitle: tr('', 'Fast replies'),
    });
  });

  it('platform_sends_currency_code_timezone_and_store_copy', async () => {
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
    const code = await screen.findByLabelText('Currency code (ISO 4217)');
    expect(code).toHaveValue('EGP');
    fireEvent.change(code, { target: { value: ' usd ' } });
    const zone = screen.getByRole('combobox', { name: 'Business time zone' });
    expect(zone).toHaveValue('Africa/Cairo');
    const zones = within(zone).getAllByRole('option').map((o) => o.getAttribute('value'));
    expect(zones[0]).toBe('');
    expect(zones).toEqual(expect.arrayContaining(['Europe/London', 'America/New_York', 'Asia/Dubai']));
    fireEvent.change(zone, { target: { value: 'Asia/Dubai' } });
    fireEvent.change(screen.getByLabelText('Estimate note (English)'), { target: { value: 'Final price on confirmation' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(body).toMatchObject({
      currency_code: 'USD',
      business_timezone: 'Asia/Dubai',
      delivery_note: tr('التوصيل', 'Delivery'),
      estimate_note: tr('', 'Final price on confirmation'),
      stock_label: tr('متوفر', 'In stock'),
    });
  });

  it('platform_clears_the_timezone_to_null_and_shows_its_422_in_place', async () => {
    post.mockRejectedValue(validationError({ currency_code: ['The currency code must be three capital letters.'] }));
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
    await screen.findByLabelText('Currency code (ISO 4217)');
    fireEvent.change(screen.getByRole('combobox', { name: 'Business time zone' }), { target: { value: '' } });
    save();
    expect(await screen.findByText('The currency code must be three capital letters.')).toBeInTheDocument();
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
    expect((post.mock.calls[0][1] as Record<string, unknown>).business_timezone).toBeNull();
  });

  it('platform_reads_the_time_zone_list_once_per_mount_not_on_every_keystroke', async () => {
    const spy = vi.spyOn(Intl, 'supportedValuesOf');
    try {
      open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
      const code = await screen.findByLabelText('Currency code (ISO 4217)');
      const before = spy.mock.calls.length;
      fireEvent.change(code, { target: { value: 'E' } });
      fireEvent.change(code, { target: { value: 'EG' } });
      fireEvent.change(code, { target: { value: 'EGP' } });
      expect(spy.mock.calls.length).toBe(before);
    } finally {
      spy.mockRestore();
    }
  });

  it('platform_keeps_a_stored_zone_the_browser_does_not_list_and_offers_utc', async () => {
    const spy = vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Africa/Cairo', 'Europe/London']);
    bodies.platform = { ...platform, business_timezone: 'Etc/GMT-2' };
    try {
      open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
      await screen.findByLabelText('Currency code (ISO 4217)');
      const zone = screen.getByRole('combobox', { name: 'Business time zone' });
      expect(zone).toHaveValue('Etc/GMT-2');
      expect(within(zone).getAllByRole('option').map((o) => o.getAttribute('value')))
        .toEqual(['', 'Etc/GMT-2', 'Africa/Cairo', 'Europe/London', 'UTC']);
      save();
      await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
      expect((post.mock.calls[0][1] as Record<string, unknown>).business_timezone).toBe('Etc/GMT-2');
    } finally {
      spy.mockRestore();
      bodies.platform = platform;
    }
  });
  it('platform_fails_closed_when_the_settings_cannot_be_loaded_orders_stay_off', async () => {
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      return Promise.reject({ isAxiosError: true, message: 'down', response: { status: 500, data: { status: false, message: 'down' } } });
    });
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
    expect(await screen.findByRole('switch', { name: 'Accept orders' })).toHaveAttribute('aria-checked', 'false');
  });

  it('platform_time_zone_is_a_native_labelled_select_not_a_400_item_custom_list', async () => {
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
    await screen.findByLabelText('Currency code (ISO 4217)');
    const zone = screen.getByLabelText('Business time zone');
    expect(zone.tagName).toBe('SELECT');
    expect(zone).not.toHaveAttribute('tabindex', '-1');
    expect(zone).not.toHaveClass('sr-only');
    expect(zone).toHaveValue('Africa/Cairo');
    // No custom dropdown trigger echoing the zone (the native control is the only one).
    expect(screen.queryByRole('button', { name: 'Africa/Cairo' })).toBeNull();
    fireEvent.change(zone, { target: { value: 'Europe/London' } });
    expect(zone).toHaveValue('Europe/London');
    expect(zone).toHaveAccessibleDescription('Used for the daily and monthly order figures.');
  });

  it('platform_time_zone_422_is_linked_to_the_select', async () => {
    post.mockRejectedValue(validationError({ business_timezone: ['The selected time zone is invalid.'] }));
    open('platform', [PERMISSIONS.SETTINGS.PLATFORM_VIEW, PERMISSIONS.SETTINGS.PLATFORM_UPDATE]);
    await screen.findByLabelText('Currency code (ISO 4217)');
    save();
    await screen.findAllByText('The selected time zone is invalid.');
    const zone = screen.getByLabelText('Business time zone');
    expect(zone).toHaveAttribute('aria-invalid', 'true');
    expect(zone).toHaveAccessibleDescription('The selected time zone is invalid. Used for the daily and monthly order figures.');
  });
});
