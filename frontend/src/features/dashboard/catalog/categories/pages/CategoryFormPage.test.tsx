import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put: vi.fn(), delete: vi.fn() } };
});

import CategoryFormPage from './CategoryFormPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const body = (over: Record<string, unknown> = {}) => ({
  id: 4, slug: 'vitamins', path: '/categories/vitamins', name: 'Vitamins',
  translations: { name: { ar: 'فيتامينات', en: 'Vitamins' }, description: { ar: '', en: 'Daily' } },
  image_url: 'https://img.test/v.jpg', is_active: true, sort_order: 3, products_count: 2,
  created_at: null, updated_at: null, deleted_at: null, ...over,
});
const entries = (form: FormData) => Object.fromEntries(form.entries());

describe('CategoryFormPage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    // jsdom has no object-URL support; the preview only needs a string.
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    get.mockImplementation((url: string) =>
      url.endsWith('/categories/4') ? Promise.resolve(envelope(body())) : Promise.reject({ isAxiosError: true, message: 'offline' }));
  });

  it('creates with translations and an image, suggesting the slug from the English name until edited', async () => {
    post.mockResolvedValue(envelope(body()));
    renderDashboardPage(<CategoryFormPage />, { permissions: [PERMISSIONS.CATALOG.CATEGORIES_CREATE], route: '/c/new', path: '/c/new' });
    fireEvent.click(await screen.findByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Name \(English\)/), { target: { value: 'Baby Care!' } });
    expect(screen.getByLabelText('Slug')).toHaveValue('baby-care');
    // A hand-typed slug is normalised on blur, like the product form (no 422 round trip).
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: ' My Slug_ONE ' } });
    fireEvent.blur(screen.getByLabelText('Slug'));
    expect(screen.getByLabelText('Slug')).toHaveValue('my-slug-one');
    expect(screen.getByLabelText(/^Sort order/)).toHaveAttribute('max', '65535');
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText(/^Name \(English\)/), { target: { value: 'Another' } });
    expect(screen.getByLabelText('Slug')).toHaveValue('custom');
    const file = new File(['x'], 'c.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('image-input-Image'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/catalog/categories');
    const sent = entries(form);
    expect(sent.slug).toBe('custom');
    expect(sent['name[en]']).toBe('Another');
    expect(sent).toHaveProperty('name[ar]');
    expect(sent).toHaveProperty('description[ar]');
    expect((sent.image as File).name).toBe('c.png');
    expect(sent.is_active).toBe('1');
  });

  it('posts the update to the item URL, keeps the loaded slug and sends remove_image when the image is removed', async () => {
    post.mockResolvedValue(envelope(body()));
    renderDashboardPage(<CategoryFormPage />, {
      permissions: [PERMISSIONS.CATALOG.CATEGORIES_UPDATE, PERMISSIONS.CATALOG.CATEGORIES_VIEW], route: '/c/4/edit', path: '/c/:id/edit',
    });
    await waitFor(() => expect(screen.getByLabelText('Slug')).toHaveValue('vitamins'));
    fireEvent.click(screen.getByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Name \(English\)/), { target: { value: 'Vitamins Plus' } });
    expect(screen.getByLabelText('Slug')).toHaveValue('vitamins');
    fireEvent.click(screen.getByRole('button', { name: /^Remove/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/catalog/categories/4');
    const sent = entries(form);
    expect(sent.remove_image).toBe('1');
    expect(sent).not.toHaveProperty('image');
  });

  it('shows a server 422 under the slug field', async () => {
    post.mockRejectedValue({
      isAxiosError: true, message: 'invalid',
      response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: { slug: ['The slug has already been taken'] } } },
    });
    renderDashboardPage(<CategoryFormPage />, {
      permissions: [PERMISSIONS.CATALOG.CATEGORIES_UPDATE, PERMISSIONS.CATALOG.CATEGORIES_VIEW], route: '/c/4/edit', path: '/c/:id/edit',
    });
    await waitFor(() => expect(screen.getByLabelText('Slug')).toHaveValue('vitamins'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The slug has already been taken')).toBeInTheDocument();
  });
});
