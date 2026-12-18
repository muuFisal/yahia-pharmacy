import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFormPage } from './useFormPage';

const navigate = vi.fn();
const showToast = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('./useToast', () => ({ useToast: () => ({ showToast }) }));

describe('useFormPage submit lifecycle', () => {
  beforeEach(() => vi.clearAllMocks());

  it('toasts success, redirects, and flags isSubmitting mid-flight', async () => {
    let release: () => void = () => {};
    const action = vi.fn(() => new Promise<void>((r) => { release = r; }));
    const { result } = renderHook(() => useFormPage({ initial: { n: '' } }));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.submit(action, 'saved!', '/list'); });
    expect(result.current.isSubmitting).toBe(true);
    await act(async () => { release(); await pending; });
    expect(result.current.isSubmitting).toBe(false);
    expect(showToast).toHaveBeenCalledWith('saved!', 'success');
    expect(navigate).toHaveBeenCalledWith('/list');
  });

  it('ignores a second submit while one is in flight', async () => {
    let release: () => void = () => {};
    const action = vi.fn(() => new Promise<void>((r) => { release = r; }));
    const { result } = renderHook(() => useFormPage({ initial: { n: '' } }));
    let p1: Promise<void> = Promise.resolve();
    let p2: Promise<void> = Promise.resolve();
    act(() => {
      p1 = result.current.submit(action, 'ok');
      p2 = result.current.submit(action, 'ok');
    });
    await act(async () => { release(); await Promise.all([p1, p2]); });
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('removes the beforeunload listener when clean and on unmount', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { result, unmount } = renderHook(() => useFormPage({ initial: { n: '' } }));
    act(() => result.current.setValue('n', 'x'));
    act(() => result.current.setValue('n', ''));
    expect(remove).toHaveBeenCalledWith('beforeunload', expect.any(Function));
    remove.mockClear();
    act(() => result.current.setValue('n', 'y'));
    unmount();
    expect(remove).toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });
});
