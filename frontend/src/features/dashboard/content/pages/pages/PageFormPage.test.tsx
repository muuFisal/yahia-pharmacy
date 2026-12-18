import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import PageFormPage from './PageFormPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const pageBody = (over: Record<string, unknown> = {}) => ({
  id: 7, slug: 'privacy', path: '/privacy', title: 'Privacy',
  translations: {
    title: { ar: 'الخصوصية', en: 'Privacy' }, content: { ar: '<p>نص</p>', en: '<p>text</p>' },
    meta_title: {}, meta_description: {},
  },
  og_image_url: null, is_published: true, is_system: true, sort_order: 2,
  created_at: null, updated_at: null, deleted_at: null, ...over,
});
const validation = (fields: Record<string, string[]>) => ({
  isAxiosError: true, message: 'invalid',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: fields } },
});
const entries = (form: FormData) => Object.fromEntries(form.entries());

describe('PageFormPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((url: string) =>
      url.endsWith('/pages/7') ? Promise.resolve(envelope(pageBody()))
        : url.endsWith('/pages/8') ? Promise.resolve(envelope(pageBody({ id: 8, slug: 'faq-extra', is_system: false })))
          : Promise.reject({ isAxiosError: true, message: 'offline' }));
  });

  it('suggests the slug from the English title until it is edited, and sends full locale maps', async () => {
    post.mockResolvedValue(envelope(pageBody()));
    renderDashboardPage(<PageFormPage />, { permissions: [PERMISSIONS.CONTENT.PAGES_CREATE], route: '/p/new', path: '/p/new' });
    fireEvent.click(await screen.findByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Title \(English\)/), { target: { value: 'Our Shipping Policy!' } });
    expect(screen.getByLabelText('Slug')).toHaveValue('our-shipping-policy');
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText(/^Title \(English\)/), { target: { value: 'Another' } });
    expect(screen.getByLabelText('Slug')).toHaveValue('custom');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/content/pages');
    const sent = entries(body);
    expect(sent.slug).toBe('custom');
    expect(sent['title[en]']).toBe('Another');
    expect(sent).toHaveProperty('title[ar]');
    expect(sent).toHaveProperty('content[ar]');
    expect(sent).toHaveProperty('meta_title[en]');
    expect(sent.is_published).toBe('0');
  });

  it('locks the slug of a system page, never sends it, and posts the update with the full title map', async () => {
    post.mockResolvedValue(envelope(pageBody()));
    renderDashboardPage(<PageFormPage />, {
      permissions: [PERMISSIONS.CONTENT.PAGES_UPDATE, PERMISSIONS.CONTENT.PAGES_VIEW], route: '/p/7/edit', path: '/p/:id/edit',
    });
    const slug = await screen.findByLabelText('Slug');
    await waitFor(() => expect(slug).toHaveValue('privacy'));
    expect(slug).toBeDisabled();
    expect(screen.getByText('The address of a system page cannot be changed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/content/pages/7');
    const sent = entries(body);
    expect(sent).not.toHaveProperty('slug');
    expect(sent['title[ar]']).toBe('الخصوصية');
    expect(sent['title[en]']).toBe('Privacy');
  });

  it('shows a server 422 under the field of the right locale, switching to its tab', async () => {
    post.mockRejectedValue(validation({ 'content.en': ['The English content is too long'] }));
    renderDashboardPage(<PageFormPage />, {
      permissions: [PERMISSIONS.CONTENT.PAGES_UPDATE, PERMISSIONS.CONTENT.PAGES_VIEW], route: '/p/8/edit', path: '/p/:id/edit',
    });
    await waitFor(() => expect(screen.getByLabelText('Slug')).toHaveValue('faq-extra'));
    expect(screen.getByLabelText('Slug')).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The English content is too long')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('PageFormPage seo preview and tab switching', () => {
  it('uses the SEO title template of the previewed locale when the admin can read it', async () => {
    get.mockImplementation((url: string) =>
      url.endsWith('/settings/seo') ? Promise.resolve(envelope({ title_template: { ar: '%s | صيدلية', en: '%s | Yahia' } }))
        : url.endsWith('/pages/8') ? Promise.resolve(envelope(pageBody({ id: 8, slug: 'x', is_system: false })))
          : Promise.reject({ isAxiosError: true, message: 'offline' }));
    renderDashboardPage(<PageFormPage />, {
      permissions: [PERMISSIONS.CONTENT.PAGES_UPDATE, PERMISSIONS.CONTENT.PAGES_VIEW, PERMISSIONS.SETTINGS.SEO_VIEW],
      route: '/p/8/edit', path: '/p/:id/edit',
    });
    await waitFor(() => expect(screen.getByTestId('seo-preview')).toHaveTextContent('الخصوصية | صيدلية'));
    fireEvent.click(screen.getByRole('tab', { name: 'English' }));
    expect(screen.getByTestId('seo-preview')).toHaveTextContent('Privacy | Yahia');
  });

  it('jumps to the failing locale on every failed submit, even after the user moved away', async () => {
    get.mockImplementation((url: string) =>
      url.endsWith('/pages/8') ? Promise.resolve(envelope(pageBody({ id: 8, slug: 'x', is_system: false })))
        : Promise.reject({ isAxiosError: true, message: 'offline' }));
    post.mockRejectedValue(validation({ 'content.en': ['Too long'] }));
    renderDashboardPage(<PageFormPage />, {
      permissions: [PERMISSIONS.CONTENT.PAGES_UPDATE, PERMISSIONS.CONTENT.PAGES_VIEW], route: '/p/8/edit', path: '/p/:id/edit',
    });
    await waitFor(() => expect(screen.getByLabelText('Slug')).toHaveValue('x'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Too long');
    fireEvent.click(screen.getByRole('tab', { name: 'العربية' }));
    expect(screen.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true'));
  });
});
