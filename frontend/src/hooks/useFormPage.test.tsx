import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/ui/Toast/ToastProvider';
import { ApiError } from '../lib/api/errors';
import { useFormPage } from './useFormPage';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ToastProvider><MemoryRouter>{children}</MemoryRouter></ToastProvider>
);

describe('useFormPage', () => {
  it('tracks dirty state and registers beforeunload only when dirty', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const { result } = renderHook(() => useFormPage({ initial: { name: '' } }), { wrapper });
    expect(result.current.isDirty).toBe(false);
    act(() => result.current.setValue('name', 'x'));
    expect(result.current.isDirty).toBe(true);
    expect(add).toHaveBeenCalledWith('beforeunload', expect.any(Function));
    act(() => result.current.setValue('name', ''));
    expect(result.current.isDirty).toBe(false);
  });

  it('cancels a real beforeunload event only while dirty, and stops after a save re-baselines', async () => {
    const fire = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const { result } = renderHook(() => useFormPage({ initial: { name: '' } }), { wrapper });
    expect(fire()).toBe(false);
    act(() => result.current.setValue('name', 'x'));
    expect(fire()).toBe(true);
    await act(() => result.current.submit(async () => 'ok', 'Saved'));
    expect(result.current.isDirty).toBe(false);
    expect(fire()).toBe(false);
  });

  it('counts picking a different file as a change (JSON would print both files as {})', () => {
    const first = new File(['a'], 'a.png');
    const { result } = renderHook(() => useFormPage<{ image: File | null }>({ initial: { image: first } }), { wrapper });
    act(() => result.current.setValue('image', new File(['b'], 'b.png')));
    expect(result.current.isDirty).toBe(true);
    act(() => result.current.setValue('image', first));
    expect(result.current.isDirty).toBe(false);
  });

  it('does not register beforeunload when warnOnLeave is false', () => {
    const add = vi.spyOn(window, 'addEventListener');
    add.mockClear();
    const { result } = renderHook(() => useFormPage({ initial: { name: '' }, warnOnLeave: false }), { wrapper });
    act(() => result.current.setValue('name', 'x'));
    expect(result.current.isDirty).toBe(true);
    expect(add).not.toHaveBeenCalledWith('beforeunload', expect.any(Function));
  });

  it('loads data and exposes load errors', async () => {
    const ok = renderHook(() => useFormPage({ initial: { n: '' }, load: () => Promise.resolve({ n: 'a' }) }), { wrapper });
    expect(ok.result.current.isLoading).toBe(true);
    await waitFor(() => expect(ok.result.current.isLoading).toBe(false));
    expect(ok.result.current.values).toEqual({ n: 'a' });
    expect(ok.result.current.isDirty).toBe(false);

    const bad = renderHook(() => useFormPage({ initial: { n: '' }, load: () => Promise.reject(new ApiError('m', 500, 'SERVER_ERROR')) }), { wrapper });
    await waitFor(() => expect(bad.result.current.loadError?.status).toBe(500));
  });

  it('submit clears dirty on success and keeps field errors on failure', async () => {
    const { result } = renderHook(() => useFormPage({ initial: { n: '' } }), { wrapper });
    act(() => result.current.setValue('n', 'v'));
    const fail = new ApiError('invalid', 422, 'VALIDATION_ERROR', { n: ['required'] });
    await act(() => result.current.submit(() => Promise.reject(fail), 'ok'));
    expect(result.current.submitError?.getFieldError('n')).toBe('required');
    expect(result.current.isDirty).toBe(true);
    await act(() => result.current.submit(() => Promise.resolve(), 'ok'));
    expect(result.current.submitError).toBeNull();
    expect(result.current.isDirty).toBe(false);
    expect(result.current.isSubmitting).toBe(false);
  });
});
