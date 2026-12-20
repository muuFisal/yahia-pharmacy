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
const home = {
  hero: {
    visible: true, badge: tr('شارة', 'Badge'), title_line1: tr('صيدلية', 'Pharmacy'), title_line2: {}, subtitle: {},
    cta_primary_label: {}, cta_secondary_label: {},
    highlights: [{ icon: 'electric_moped', title: tr('توصيل', 'Delivery'), subtitle: {} }],
    card_title: {}, card_description: {}, trusted_value: '+25,000', trusted_label: {},
  },
  hero_image: null, hero_image_url: null,
  prescription_banner: { visible: true, pill: {}, title: tr('روشتة', 'Prescription'), subtitle: {}, checks: [{ text: tr('سريع', 'Fast') }], cta_label: {} },
  trust_features: { visible: true, items: [{ icon: 'verified', title: tr('أصلي', 'Genuine'), description: {} }] },
  about: {
    visible: true, pill: {}, title: {}, subtitle: {}, description: {}, years_value: '12+', years_title: {}, years_subtitle: {},
    badge: {}, cta_label: {}, stats: [{ value: '10', label: tr('عميل', 'Clients') }],
    features: [{ icon: 'spa', title: tr('عناية', 'Care'), description: {} }],
  },
  about_image: null, about_image_url: null,
  categories_section: { visible: true, pill: {}, title: tr('الأقسام', 'Shop by category'), subtitle: {} },
  offers_section: { visible: true, pill: {}, title: {}, subtitle: {}, badge: tr('خصم', 'Discount'), limit: 8 },
  products_section: { visible: true, pill: {}, title: {}, subtitle: {}, cta_label: tr('الكل', 'View all'), limit: null, sort: 'best_sellers' },
  sections_order: ['hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'about', 'trust_features'],
};
const productSorts = [
  { value: 'best_sellers', label: 'Best sellers' },
  { value: 'newest', label: 'Newest' },
];
const validationError = (errors: Record<string, string[]>) => ({
  isAxiosError: true, message: 'Request failed',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'The given data was invalid.', errors } },
});
const PERMS = [PERMISSIONS.SETTINGS.HOME_VIEW, PERMISSIONS.SETTINGS.HOME_UPDATE];
const open = (permissions: string[] = PERMS) =>
  renderDashboardPage(<SettingsPage />, { permissions, route: '/admin/dashboard/settings/home', path: '/admin/dashboard/settings/:group' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));
const expand = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));

describe('HomeTab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    resetActiveLocalesCache();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/system/enums/product_sorts')) return Promise.resolve(envelope(productSorts));
      return Promise.resolve(envelope(home));
    });
    post.mockResolvedValue(envelope(home));
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('shows_the_home_tab_only_with_the_home_view_permission', async () => {
    open([PERMISSIONS.SETTINGS.SEO_VIEW]);
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['SEO']);
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/settings/home'))).toBe(false);
  });

  it('is_read_only_without_the_update_permission', async () => {
    open([PERMISSIONS.SETTINGS.HOME_VIEW]);
    expect(await screen.findByDisplayValue('+25,000')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('loads_a_group_whose_sections_are_null_or_empty_lists_without_crashing', async () => {
    const empty = Object.fromEntries(Object.keys(home).map((key) => [key, null]));
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/system/enums/product_sorts')) return Promise.resolve(envelope(productSorts));
      return Promise.resolve(envelope({ ...empty, sections_order: [], trust_features: { visible: true, items: [] } }));
    });
    open();
    // The editor still renders every section and its fields, empty.
    expect(await screen.findByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.queryByDisplayValue('+25,000')).toBeNull();
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it('caps every text input at its schema length (maxLength mirrors the backend)', async () => {
    open();
    const trusted = await screen.findByDisplayValue('+25,000');
    expect(trusted).toHaveAttribute('maxLength', '20');
  });

  it('sends_a_hidden_section_and_every_section_whole_as_json', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    fireEvent.click(screen.getByRole('switch', { name: 'Show on the storefront: Prescription banner' }));
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] as [string, Record<string, Record<string, unknown>>];
    expect(url).toBe('/v1/admin/settings/home');
    expect(body).not.toBeInstanceOf(FormData);
    expect(body.prescription_banner.visible).toBe(false);
    expect(body.prescription_banner.checks).toEqual([{ text: tr('سريع', 'Fast') }]);
    expect(body.hero.visible).toBe(true);
    expect(body.hero.highlights).toEqual([{ icon: 'electric_moped', title: tr('توصيل', 'Delivery'), subtitle: tr('', '') }]);
    expect(body.about.stats).toEqual([{ value: '10', label: tr('عميل', 'Clients') }]);
  });

  it('sends_the_three_catalog_sections_whole_and_toggles_their_visibility', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    fireEvent.click(screen.getByRole('switch', { name: 'Show on the storefront: Offers section' }));
    expand('Categories section');
    fireEvent.change(within(screen.getByRole('region', { name: 'Categories section' })).getByLabelText('Title (English)'),
      { target: { value: ' Browse ' } });
    expand('Products section');
    expect(within(screen.getByRole('region', { name: 'Products section' })).getByLabelText('Button label (English)')).toHaveValue('View all');
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as Record<string, Record<string, unknown>>;
    expect(body.categories_section).toEqual({
      visible: true, pill: tr('', ''), title: tr('الأقسام', 'Browse'), subtitle: tr('', ''),
    });
    expect(body.offers_section).toEqual({
      visible: false, pill: tr('', ''), title: tr('', ''), subtitle: tr('', ''), badge: tr('خصم', 'Discount'), limit: 8,
    });
    expect(body.products_section).toEqual({
      visible: true, pill: tr('', ''), title: tr('', ''), subtitle: tr('', ''), cta_label: tr('الكل', 'View all'),
      limit: null, sort: 'best_sellers',
    });
  });

  it('reorders_the_home_sections_and_sends_the_full_order', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    const order = screen.getByRole('region', { name: 'Section order' });
    const rows = within(order).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Hero')]));
    expect(within(rows[0]).getByRole('button', { name: 'Move up' })).toBeDisabled();
    // move "Offers section" (3rd) above "Categories section" (2nd)
    fireEvent.click(within(rows[2]).getByRole('button', { name: 'Move up' }));
    expect(within(order).getAllByRole('listitem')[1]).toHaveTextContent('Offers section');
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as { sections_order: string[] };
    expect(body.sections_order).toEqual(['hero', 'offers_section', 'categories_section', 'prescription_banner', 'products_section', 'about', 'trust_features']);
  });

  it('completes_a_partial_stored_order_with_the_missing_sections', async () => {
    get.mockImplementation((url: string) => {
      if (url.endsWith('/system/languages')) return Promise.resolve(envelope(languages));
      if (url.endsWith('/system/enums/product_sorts')) return Promise.resolve(envelope(productSorts));
      return Promise.resolve(envelope({ ...home, sections_order: ['about', 'bogus', 'hero'] }));
    });
    open();
    await screen.findByDisplayValue('+25,000');
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect((post.mock.calls[0][1] as { sections_order: string[] }).sections_order)
      .toEqual(['about', 'hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'trust_features']);
  });

  it('edits_the_offers_limit_and_the_products_limit_and_sort', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    expand('Offers section');
    const offers = screen.getByRole('region', { name: 'Offers section' });
    expect(within(offers).getByLabelText('Number of products')).toHaveValue(8);
    fireEvent.change(within(offers).getByLabelText('Number of products'), { target: { value: '12' } });
    expand('Products section');
    const products = screen.getByRole('region', { name: 'Products section' });
    fireEvent.change(within(products).getByLabelText('Number of products'), { target: { value: '16' } });
    const sort = within(products).getByRole('combobox', { name: 'Sort products by' });
    expect(await within(sort).findByRole('option', { name: 'Newest' })).toBeInTheDocument();
    fireEvent.change(sort, { target: { value: 'newest' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as Record<string, Record<string, unknown>>;
    expect(body.offers_section.limit).toBe(12);
    expect(body.products_section).toMatchObject({ limit: 16, sort: 'newest' });
  });

  it('sends_a_non_integer_limit_as_typed_so_the_backend_explains_it', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    expand('Offers section');
    fireEvent.change(within(screen.getByRole('region', { name: 'Offers section' })).getByLabelText('Number of products'), { target: { value: '7.5' } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect((post.mock.calls[0][1] as Record<string, Record<string, unknown>>).offers_section.limit).toBe('7.5');
  });

  it('shows_every_section_order_422_message', async () => {
    post.mockRejectedValue(validationError({
      'sections_order.2': ['The third section is unknown.'],
      sections_order: ['The section order is invalid.'],
      'sections_order.4': ['The fifth section is repeated.'],
    }));
    open();
    await screen.findByDisplayValue('+25,000');
    save();
    const order = screen.getByRole('region', { name: 'Section order' });
    await waitFor(() => expect(within(order).getAllByRole('alert').map((el) => el.textContent)).toEqual([
      'The section order is invalid.', 'The third section is unknown.', 'The fifth section is repeated.',
    ]));
  });

  it('shows_a_limit_422_inside_its_section', async () => {
    post.mockRejectedValue(validationError({ 'offers_section.limit': ['The limit must be between 4 and 24.'] }));
    open();
    await screen.findByDisplayValue('+25,000');
    save();
    const offers = await screen.findByRole('region', { name: 'Offers section' });
    expect(await within(offers).findByText('The limit must be between 4 and 24.')).toBeInTheDocument();
  });

  it('adds_a_trust_feature_with_an_icon_picked_from_the_curated_list', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    expand('Trust features');
    fireEvent.click(screen.getByRole('button', { name: 'Add: Features' }));
    const row = screen.getByRole('group', { name: 'Features 2' });
    fireEvent.click(within(row).getByRole('button', { name: 'Choose icon' }));
    fireEvent.click(within(row).getByRole('button', { name: 'medication' }));
    fireEvent.change(within(row).getByLabelText('Title (English)'), { target: { value: ' Open late ' } });
    expect(within(row).getByTestId('icon-preview')).toHaveTextContent('medication');
    save();
    await waitFor(() => expect(post).toHaveBeenCalled());
    const body = post.mock.calls[0][1] as { trust_features: { items: Array<Record<string, unknown>> } };
    expect(body.trust_features.items).toHaveLength(2);
    expect(body.trust_features.items[1]).toMatchObject({ icon: 'medication', title: { ar: '', en: 'Open late' } });
  });

  it('flags_an_invalid_icon_name_inline', async () => {
    open();
    const row = await screen.findByRole('group', { name: 'Highlights 1' });
    fireEvent.change(within(row).getByLabelText('Icon'), { target: { value: 'Bad Icon!' } });
    expect(within(row).getByText(/lowercase letters, digits and underscores/)).toBeInTheDocument();
  });

  it('maps_dotted_422_keys_to_the_right_locale_field', async () => {
    post.mockRejectedValue(validationError({
      'hero.highlights.0.title.ar': ['Highlight title is too long'],
      'trust_features.items': ['Too many items'],
    }));
    open();
    await screen.findByDisplayValue('+25,000');
    save();
    const row = await screen.findByRole('group', { name: 'Highlights 1' });
    expect(within(row).getByText('Highlight title is too long')).toBeInTheDocument();
    // the collapsed section with an error opens by itself and shows its list-level error
    expect(await screen.findByText('Too many items')).toBeInTheDocument();
  });

  it('uses_multipart_when_an_image_changed', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    const file = new File(['x'], 'hero.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('image-input-Hero image'), { target: { files: [file] } });
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [, body] = post.mock.calls[0] as [string, FormData];
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('hero_image')).toBeInstanceOf(File);
    expect(body.get('hero[visible]')).toBe('1');
    expect(body.get('hero[highlights][0][title][ar]')).toBe('توصيل');
  });

  it('sends_one_multipart_request_without_the_emptied_list_keys_when_an_image_changed', async () => {
    open();
    await screen.findByDisplayValue('+25,000');
    const file = new File(['x'], 'hero.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('image-input-Hero image'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Highlights 1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1] as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('hero_image')).toBeInstanceOf(File);
    expect(body.get('hero[visible]')).toBe('1');
    expect([...body.keys()].some((key) => key.startsWith('hero[highlights]'))).toBe(false);
  });

  it.each([
    ['Hero', 'Highlights', 4],
    ['Prescription banner', 'Checklist', 5],
    ['Trust features', 'Features', 8],
    ['About block', 'Features', 6],
    ['About block', 'Statistics', 6],
  ])('disables_add_at_the_cap_of_%s_%s', async (section, list, cap) => {
    open();
    await screen.findByDisplayValue('+25,000');
    if (section !== 'Hero') expand(section);
    const add = screen.getByRole('button', { name: `Add: ${list}` });
    for (let i = 0; i < 20 && !(add as HTMLButtonElement).disabled; i += 1) fireEvent.click(add);
    expect(add).toBeDisabled();
    expect(within(screen.getByRole('group', { name: list })).getAllByRole('group', { name: new RegExp(`^${list} \\d+$`) })).toHaveLength(cap);
  });
});
