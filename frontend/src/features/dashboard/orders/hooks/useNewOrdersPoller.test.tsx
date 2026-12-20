import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

const { get, chime, isChimeMuted, armChimeOnGesture } = vi.hoisted(() => ({
  get: vi.fn(),
  chime: vi.fn(),
  isChimeMuted: vi.fn(() => false),
  armChimeOnGesture: vi.fn(),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiClient: { get, post: vi.fn(), delete: vi.fn(), put: vi.fn() } };
});
vi.mock('../lib/chime', () => ({ chime, isChimeMuted, armChimeOnGesture }));

import { useNewOrdersPoller } from './useNewOrdersPoller';

const Harness = ({ enabled = true }: { enabled?: boolean }) => {
  const { count } = useNewOrdersPoller(enabled);
  return <output data-testid="count">{String(count)}</output>;
};

let visibility: DocumentVisibilityState = 'visible';
const setVisibility = (next: DocumentVisibilityState) => {
  visibility = next;
  document.dispatchEvent(new Event('visibilitychange'));
};
const respond = (count: number) => get.mockResolvedValue({ data: { status: true, code: 200, message: '', data: { count } } });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const newCountCalls = () => get.mock.calls.filter(([url]) => url === '/v1/admin/orders/new-count');

describe('useNewOrdersPoller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    get.mockReset();
    chime.mockReset();
    isChimeMuted.mockReset();
    isChimeMuted.mockReturnValue(false);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads the count immediately without a chime or toast on the first load', async () => {
    respond(3);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    expect(screen.getByTestId('count')).toHaveTextContent('3');
    expect(chime).not.toHaveBeenCalled();
    expect(screen.queryByText('New order received')).not.toBeInTheDocument();
  });

  it('polls every 30 seconds', async () => {
    respond(0);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    expect(newCountCalls()).toHaveLength(1);
    await tick(29_000);
    expect(newCountCalls()).toHaveLength(1);
    await tick(1_000);
    expect(newCountCalls()).toHaveLength(2);
    await tick(30_000);
    expect(newCountCalls()).toHaveLength(3);
  });

  it('plays the chime and shows a toast with a link to the list when the count increases', async () => {
    respond(1);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    respond(2);
    await tick(30_000);
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(chime).toHaveBeenCalledTimes(1);
    expect(screen.getByText('New order received')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View orders' })).toBeInTheDocument();
  });

  it('stays silent when the count drops or stays the same', async () => {
    respond(2);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    respond(2);
    await tick(30_000);
    respond(1);
    await tick(30_000);
    expect(chime).not.toHaveBeenCalled();
    expect(screen.queryByText('New order received')).not.toBeInTheDocument();
  });

  it('keeps the toast but skips the chime when muted', async () => {
    respond(0);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    isChimeMuted.mockReturnValue(true);
    respond(1);
    await tick(30_000);
    expect(chime).not.toHaveBeenCalled();
    expect(screen.getByText('New order received')).toBeInTheDocument();
  });

  it('pauses while the tab is hidden and refetches at once when it becomes visible', async () => {
    respond(0);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    setVisibility('hidden');
    await tick(90_000);
    expect(newCountCalls()).toHaveLength(1);
    respond(2);
    setVisibility('visible');
    await tick(0);
    expect(newCountCalls()).toHaveLength(2);
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(chime).toHaveBeenCalledTimes(1);
  });

  it('keeps no interval timer while the tab is hidden and restarts the 30 s cadence when visible again', async () => {
    respond(0);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    const withTimer = vi.getTimerCount();
    setVisibility('hidden');
    expect(vi.getTimerCount()).toBe(withTimer - 1);
    setVisibility('visible');
    await tick(0);
    expect(vi.getTimerCount()).toBe(withTimer);
    const calls = newCountCalls().length;
    await tick(30_000);
    expect(newCountCalls()).toHaveLength(calls + 1);
  });

  it('does not poll when disabled (no orders.list permission)', async () => {
    respond(5);
    renderWithProviders(<Harness enabled={false} />, { language: 'en' });
    await tick(60_000);
    expect(get).not.toHaveBeenCalled();
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });

  it('keeps the last count when a poll fails, and aborts the in-flight request on unmount', async () => {
    respond(2);
    const { unmount } = renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    get.mockRejectedValue(new Error('offline'));
    await tick(30_000);
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    let signal: AbortSignal | undefined;
    get.mockImplementation((_url: string, config?: { signal?: AbortSignal }) => {
      signal = config?.signal;
      return new Promise(() => {});
    });
    await tick(30_000);
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('arms the chime for the first user gesture', async () => {
    respond(0);
    renderWithProviders(<Harness />, { language: 'en' });
    await tick(0);
    expect(armChimeOnGesture).toHaveBeenCalled();
  });
});
