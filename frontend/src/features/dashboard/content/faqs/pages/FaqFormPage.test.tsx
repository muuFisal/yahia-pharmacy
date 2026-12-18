import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put, delete: vi.fn() } };
});

import FaqFormPage from './FaqFormPage';
import FaqCategoryFormPage from './FaqCategoryFormPage';

const envelope = <T,>(data: T) => ({ data: { status: true, code: 200, message: 'ok', data } });
const validation = (fields: Record<string, string[]>) => ({
  isAxiosError: true, message: 'invalid',
  response: { status: 422, data: { status: false, code: 'VALIDATION_ERROR', message: 'invalid', errors: fields } },
});
const category = { id: 5, name: 'Orders', translations: { name: { en: 'Orders' } }, is_active: true, sort_order: 1, faqs_count: 0, created_at: null, updated_at: null, deleted_at: null };

describe('FaqFormPage', () => {
  beforeEach(() => {
    [get, post, put].forEach((m) => m.mockReset());
    get.mockImplementation((url: string) => url.endsWith('/faq-categories')
      ? Promise.resolve(envelope([category]))
      : Promise.reject({ isAxiosError: true, message: 'offline' }));
  });

  it('sends full question and answer maps for every active locale plus the chosen category', async () => {
    post.mockResolvedValue(envelope({}));
    renderDashboardPage(<FaqFormPage />, { permissions: [PERMISSIONS.CONTENT.FAQS_CREATE, PERMISSIONS.CONTENT.FAQ_CATEGORIES_LIST], route: '/f/new', path: '/f/new' });
    fireEvent.click(await screen.findByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Question \(English\)/), { target: { value: 'How long?' } });
    fireEvent.change(screen.getByLabelText(/^Answer \(English\)/), { target: { value: 'Two days.\nMaybe three.' } });
    expect(screen.getByText(/22 \/ 5000/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Orders', hidden: true })).toBeInTheDocument());
    fireEvent.change(screen.getByRole('combobox', { hidden: true }), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith('/v1/admin/content/faqs', {
      faq_category_id: 5, question: { ar: '', en: 'How long?' }, answer: { ar: '', en: 'Two days.\nMaybe three.' }, is_active: true,
    });
  });

  it('jumps to the locale tab holding a server error', async () => {
    put.mockRejectedValue(validation({ 'answer.en': ['The English answer may not contain HTML'] }));
    get.mockImplementation((url: string) => url.endsWith('/faqs/9')
      ? Promise.resolve(envelope({ id: 9, faq_category_id: null, question: 'Q', translations: { question: { ar: 'س', en: 'Q' }, answer: { ar: 'ج', en: '<b>A</b>' } }, is_active: true, sort_order: 1, created_at: null, updated_at: null, deleted_at: null }))
      : Promise.reject({ isAxiosError: true, message: 'offline' }));
    renderDashboardPage(<FaqFormPage />, { permissions: [PERMISSIONS.CONTENT.FAQS_UPDATE, PERMISSIONS.CONTENT.FAQS_VIEW], route: '/f/9/edit', path: '/f/:id/edit' });
    await waitFor(() => expect(screen.getByLabelText(/^Question/)).toHaveValue('س'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The English answer may not contain HTML')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('FaqFormPage without the category list permission', () => {
  it('keeps the stored category when the select is hidden', async () => {
    [get, post, put].forEach((m) => m.mockReset());
    put.mockResolvedValue(envelope({}));
    get.mockImplementation((url: string) => url.endsWith('/faqs/9')
      ? Promise.resolve(envelope({ id: 9, faq_category_id: 5, question: 'Q', translations: { question: { ar: 'س', en: 'Q' }, answer: { ar: 'ج', en: 'A' } }, is_active: true, sort_order: 1, created_at: null, updated_at: null, deleted_at: null }))
      : Promise.reject({ isAxiosError: true, message: 'offline' }));
    renderDashboardPage(<FaqFormPage />, { permissions: [PERMISSIONS.CONTENT.FAQS_UPDATE, PERMISSIONS.CONTENT.FAQS_VIEW], route: '/f/9/edit', path: '/f/:id/edit' });
    await waitFor(() => expect(screen.getByLabelText(/^Question/)).toHaveValue('س'));
    expect(screen.queryByText('Category')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][1]).toMatchObject({ faq_category_id: 5 });
  });
});

describe('FaqCategoryFormPage', () => {
  it('sends the full name map', async () => {
    [get, post, put].forEach((m) => m.mockReset());
    post.mockResolvedValue(envelope({}));
    renderDashboardPage(<FaqCategoryFormPage />, { permissions: [PERMISSIONS.CONTENT.FAQ_CATEGORIES_CREATE], route: '/c/new', path: '/c/new' });
    fireEvent.click(await screen.findByRole('tab', { name: 'English' }));
    fireEvent.change(screen.getByLabelText(/^Name \(English\)/), { target: { value: 'Orders' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/content/faq-categories', { name: { ar: '', en: 'Orders' }, is_active: true }));
  });
});
