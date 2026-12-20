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
const messaging = {
  prescription_message: tr('روشتة من {brand}', 'Prescription for {brand}'),
  consultation_message: tr('استشارة', 'Consultation'),
  contact_greeting: tr('أهلا {name}', 'Hello {name}'),
  order_greeting: tr('طلب {number}', 'Order {number}'),
  order_prescription_line: {},
  // PHP serialises an empty translation map as a list
  floating_label: [],
};
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});
const PERMS = [PERMISSIONS.SETTINGS.MESSAGING_VIEW, PERMISSIONS.SETTINGS.MESSAGING_UPDATE];
const open = (permissions: string[] = PERMS) =>
  renderDashboardPage(<SettingsPage />, { permissions, route: '/admin/dashboard/settings/messaging', path: '/admin/dashboard/settings/:group' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));
const template = (name: string) => screen.getByRole('region', { name });

describe('MessagingTab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) =>
      Promise.resolve(envelope(url.endsWith('/system/languages') ? languages : messaging)));
    post.mockResolvedValue(envelope(messaging));
  });

  it('shows_the_tab_only_with_the_messaging_view_permission_and_is_read_only_without_update', async () => {
    open([PERMISSIONS.SETTINGS.MESSAGING_VIEW]);
    const tabs = await screen.findAllByRole('tab', { name: 'WhatsApp messages' });
    expect(tabs).toHaveLength(1);
    expect(await screen.findByDisplayValue('روشتة من {brand}')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('lets_a_view_only_admin_read_every_locale_of_every_template', async () => {
    open([PERMISSIONS.SETTINGS.MESSAGING_VIEW]);
    expect(await screen.findByDisplayValue('Prescription for {brand}')).toBeDisabled();
    expect(screen.getByDisplayValue('Order {number}')).toBeInTheDocument();
    expect(within(template('Order greeting')).getByLabelText('Order greeting (English)')).toHaveValue('Order {number}');
    expect(screen.queryByRole('tab', { name: 'English' })).not.toBeInTheDocument();
  });

  it('never_inserts_a_placeholder_that_would_be_cut_at_the_length_limit', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    const contact = template('Contact form greeting');
    fireEvent.change(within(contact).getByLabelText('Contact form greeting (العربية)'), { target: { value: 'x'.repeat(493) } });
    expect(within(contact).getByRole('button', { name: 'Insert {name}' })).not.toBeDisabled();
    expect(within(contact).getByRole('button', { name: 'Insert {brand}' })).toBeDisabled();
    fireEvent.click(within(contact).getByRole('button', { name: 'Insert {name}' }));
    expect(within(contact).getByLabelText('Contact form greeting (العربية)')).toHaveValue(`${'x'.repeat(493)} {name}`);
  });

  it('counts_characters_by_code_point_like_the_backend_so_emoji_leave_room_for_a_placeholder', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    const contact = template('Contact form greeting');
    const field = within(contact).getByLabelText('Contact form greeting (العربية)');
    // 490 emoji: 490 characters for mb_strlen (980 UTF-16 units); 490 + space + {brand} = 498 <= 500.
    fireEvent.change(field, { target: { value: '💊'.repeat(490) } });
    expect(within(contact).getByRole('button', { name: 'Insert {brand}' })).not.toBeDisabled();
    expect(field).not.toHaveAttribute('maxlength');
  });

  it('caps_typed_text_at_the_limit_in_code_points', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    const label = template('Floating button label');
    const field = within(label).getByLabelText('Floating button label (العربية)');
    fireEvent.change(field, { target: { value: '💊'.repeat(30) } });
    expect(field).toHaveValue('💊'.repeat(30));
    fireEvent.change(field, { target: { value: '💊'.repeat(45) } });
    expect(field).toHaveValue('💊'.repeat(40));
  });

  it('lists_the_allowed_placeholders_of_each_template', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    const contact = template('Contact form greeting');
    expect(within(contact).getByText('{brand}')).toBeInTheDocument();
    expect(within(contact).getByText('{name}')).toBeInTheDocument();
    expect(within(contact).queryByText('{number}')).not.toBeInTheDocument();
    expect(within(template('Order greeting')).getByText('{number}')).toBeInTheDocument();
    expect(within(template('Floating button label')).getByText(/Placeholders are not allowed/)).toBeInTheDocument();
  });

  it('inserts_a_placeholder_into_the_active_locale', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    const consultation = template('Consultation message');
    fireEvent.click(within(consultation).getByRole('tab', { name: 'English' }));
    fireEvent.click(within(consultation).getByRole('button', { name: 'Insert {brand}' }));
    expect(within(consultation).getByLabelText('Consultation message (English)')).toHaveValue('Consultation {brand}');
  });

  it('sends_every_template_with_every_active_locale', async () => {
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/v1/admin/settings/messaging');
    expect(body).toEqual({
      prescription_message: tr('روشتة من {brand}', 'Prescription for {brand}'),
      consultation_message: tr('استشارة', 'Consultation'),
      contact_greeting: tr('أهلا {name}', 'Hello {name}'),
      order_greeting: tr('طلب {number}', 'Order {number}'),
      order_prescription_line: tr('', ''),
      floating_label: tr('', ''),
    });
  });

  it('shows_a_rejected_placeholder_under_its_template_and_opens_that_locale', async () => {
    post.mockRejectedValue(validationError({ 'order_greeting.en': ['Unknown placeholder {total}.'] }));
    open();
    await screen.findByDisplayValue('روشتة من {brand}');
    save();
    const order = template('Order greeting');
    expect(await within(order).findByText('Unknown placeholder {total}.')).toBeInTheDocument();
    expect(within(order).getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('The given data was invalid.')).not.toBeInTheDocument();
  });
});
