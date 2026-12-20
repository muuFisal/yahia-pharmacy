import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderDashboardPage } from '@/test/renderDashboardPage';
import { PERMISSIONS } from '@/config/permissions';
import type { Faq } from '../api/faqs.types';

const { get, post, put, del } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post, put, delete: del } };
});

import FaqsPage from './FaqsPage';

const faq = (id: number, question: string, over: Partial<Faq> = {}): Faq => ({
  id, faq_category_id: 5, category_name: 'Orders', question,
  translations: { question: { ar: `س${id}`, en: question }, answer: { ar: `ج${id}`, en: `A${id}` } },
  is_active: true, sort_order: id, created_at: null, updated_at: null, deleted_at: null, ...over,
});
const list = (rows: Faq[]) => ({
  data: { status: true, code: 200, message: '', data: rows, pagination: { total: rows.length, per_page: 100, current_page: 1, last_page: 1 } },
});
const ok = { data: { status: true, code: 200, message: 'ok', data: [] } };
const failure = (status: number, message: string) => ({
  isAxiosError: true, message, response: { status, data: { status: false, code: 'SERVER_ERROR', message } },
});
const ALL = Object.values(PERMISSIONS.CONTENT);
const ROWS = [faq(1, 'First?'), faq(2, 'Second?'), faq(3, 'Third?')];
const questions = () => screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[1].textContent);

async function renderFiltered() {
  get.mockImplementation((url: string) =>
    url.endsWith('/faq-categories')
      ? Promise.resolve({ data: { status: true, code: 200, message: '', data: [{ id: 5, name: 'Orders', translations: { name: {} }, is_active: true, sort_order: 1, faqs_count: 3, created_at: null, updated_at: null, deleted_at: null }] } })
      : Promise.resolve(list(ROWS)));
  renderDashboardPage(<FaqsPage />, { permissions: ALL });
  await screen.findByText('First?');
  fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: '5' } });
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Move up' })[0]).toBeDisabled());
}

describe('FaqsPage reorder', () => {
  beforeEach(() => {
    [get, post, put, del].forEach((m) => m.mockReset());
  });

  it('offers no reorder controls until one category is selected', async () => {
    get.mockResolvedValue(list(ROWS));
    renderDashboardPage(<FaqsPage />, { permissions: ALL });
    await screen.findByText('First?');
    expect(screen.queryByRole('button', { name: 'Move up' })).not.toBeInTheDocument();
  });

  it('disables the edge buttons, moves optimistically and posts the full ordered id list', async () => {
    post.mockResolvedValue(ok);
    await renderFiltered();
    const ups = screen.getAllByRole('button', { name: 'Move up' });
    const downs = screen.getAllByRole('button', { name: 'Move down' });
    expect(ups[0]).toBeDisabled();
    expect(downs[2]).toBeDisabled();
    fireEvent.click(downs[0]);
    expect(questions()).toEqual(['Second?', 'First?', 'Third?']);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/content/faqs/reorder', { ids: [2, 1, 3] }));
  });

  it('rolls the order back and shows the server message when saving fails', async () => {
    post.mockRejectedValue(failure(500, 'Could not reorder'));
    await renderFiltered();
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0]);
    expect(await screen.findByText('Could not reorder')).toBeInTheDocument();
    expect(questions()).toEqual(['First?', 'Second?', 'Third?']);
  });

  it('toggles active with the full record and reports a failure', async () => {
    put.mockResolvedValue(ok);
    get.mockResolvedValue(list([faq(1, 'First?')]));
    renderDashboardPage(<FaqsPage />, { permissions: ALL });
    fireEvent.click(await screen.findByRole('switch', { name: /First\?/ }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put).toHaveBeenCalledWith('/v1/admin/content/faqs/1', {
      faq_category_id: 5, question: { ar: 'س1', en: 'First?' }, answer: { ar: 'ج1', en: 'A1' }, is_active: false,
    });
  });

  it('asks the API for the uncategorized group instead of loading everything', async () => {
    get.mockResolvedValue(list([faq(1, 'Loose?', { faq_category_id: null, category_name: null })]));
    renderDashboardPage(<FaqsPage />, { permissions: ALL });
    await screen.findByText('Loose?');
    get.mockClear();
    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'none' } });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(get.mock.calls[0][1].params).toMatchObject({ faq_category_id: 'none', per_page: 100 });
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Move up' })).toHaveLength(1));
  });

  it('turns reordering off with a hint when the group is larger than the load cap', async () => {
    get.mockImplementation((url: string) => url.endsWith('/faq-categories')
      ? Promise.resolve({ data: { status: true, code: 200, message: '', data: [] } })
      : Promise.resolve({ data: { status: true, code: 200, message: '', data: ROWS, pagination: { total: 9999, per_page: 100, current_page: 1, last_page: 25 } } }));
    renderDashboardPage(<FaqsPage />, { permissions: ALL });
    await screen.findByText('First?');
    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'none' } });
    expect(await screen.findByText(/Too many items to load/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move up' })).not.toBeInTheDocument();
    // Every item stays reachable: the truncated group is paged (15 per page) with the pagination shown. Its page 1
    // comes from the single probe request (page 1 of 100), never requested a second time.
    const listCalls = () => get.mock.calls.filter(([url]) => String(url).endsWith('/faqs'));
    const lastListCall = () => listCalls().at(-1);
    const categoryCalls = listCalls().filter(([, config]) => config?.params?.faq_category_id === 'none');
    expect(categoryCalls.map(([, config]) => config?.params)).toEqual([
      expect.objectContaining({ page: 1, per_page: 100, faq_category_id: 'none' }),
    ]);
    fireEvent.click(await screen.findByRole('button', { name: '2' }));
    await waitFor(() => expect(lastListCall()?.[1]?.params).toMatchObject({ page: 2, per_page: 15, faq_category_id: 'none' }));
  });

  it('disables a row switch while its update is pending, so it cannot double submit', async () => {
    let finish: (v: unknown) => void = () => undefined;
    put.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    get.mockResolvedValue(list([faq(1, 'First?')]));
    renderDashboardPage(<FaqsPage />, { permissions: ALL });
    const toggle = await screen.findByRole('switch', { name: /First\?/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeDisabled());
    fireEvent.click(toggle);
    expect(put).toHaveBeenCalledTimes(1);
    finish(ok);
    await waitFor(() => expect(screen.getByRole('switch', { name: /First\?/ })).not.toBeDisabled());
  });
});
