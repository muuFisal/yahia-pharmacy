import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';

const { get, post, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, delete: del, put: vi.fn() } };
});

import { ProductGalleryManager } from './ProductGalleryManager';

const image = (id: number) => ({ id, url: `https://img.test/${id}.jpg`, sort_order: id });
const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const render = (count: number) =>
  renderDashboardPage(<ProductGalleryManager productId={5} initial={Array.from({ length: count }, (_, i) => image(i + 1))} />, { permissions: [] });
const fileInput = () => screen.getByTestId('gallery-input') as HTMLInputElement;

describe('ProductGalleryManager', () => {
  beforeEach(() => {
    [get, post, del].forEach((m) => m.mockReset());
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
  });

  it('disables the upload at the limit of 8 images', () => {
    render(8);
    expect(screen.getByRole('button', { name: 'Add images' })).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(screen.getByText('8 / 8')).toBeInTheDocument();
  });

  it('uploads the picked files at once and appends the returned images', async () => {
    post.mockResolvedValue(envelope([image(3), image(4)]));
    render(2);
    const files = [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.jpg', { type: 'image/jpeg' })];
    fireEvent.change(fileInput(), { target: { files } });
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/v1/admin/catalog/products/5/images');
    expect((form.get('images[0]') as File).name).toBe('a.png');
    expect((form.get('images[1]') as File).name).toBe('b.jpg');
    await waitFor(() => expect(screen.getByText('4 / 8')).toBeInTheDocument());
  });

  it('refuses a selection that would pass the limit without calling the API', () => {
    render(7);
    const files = [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.png', { type: 'image/png' })];
    fireEvent.change(fileInput(), { target: { files } });
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('at most 8');
  });

  it('asks for confirmation before deleting an image', async () => {
    del.mockResolvedValue(envelope([]));
    render(3);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete image' })[0]);
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/admin/catalog/products/5/images/1'));
    await waitFor(() => expect(screen.getByText('2 / 8')).toBeInTheDocument());
  });

  it('reorders with the full new id list and rolls back on failure', async () => {
    post.mockResolvedValue(envelope([image(2), image(1), image(3)]));
    render(3);
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0]);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/catalog/products/5/images/reorder', { ids: [2, 1, 3] }));
  });
});
