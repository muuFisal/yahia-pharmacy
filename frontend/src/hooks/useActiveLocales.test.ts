import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { systemApi } from '../features/dashboard/api/system.api';
import { getFallbackLocales, resetActiveLocalesCache, useActiveLocales } from './useActiveLocales';

describe('useActiveLocales', () => {
  beforeEach(() => {
    resetActiveLocalesCache();
    vi.restoreAllMocks();
  });

  it('maps backend fields and caches per session', async () => {
    const spy = vi.spyOn(systemApi, 'languages').mockResolvedValue([
      { code: 'ar', name: 'Arabic', native_name: 'العربية', direction: 'rtl', is_default: true },
    ]);
    const first = renderHook(() => useActiveLocales());
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    expect(first.result.current.locales).toEqual([
      { code: 'ar', nativeName: 'العربية', direction: 'rtl', isDefault: true },
    ]);
    const second = renderHook(() => useActiveLocales());
    await waitFor(() => expect(second.result.current.isLoading).toBe(false));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('falls back to ar + en on failure', async () => {
    vi.spyOn(systemApi, 'languages').mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useActiveLocales());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.locales).toEqual(getFallbackLocales());
    expect(result.current.locales[0]).toMatchObject({ code: 'ar', isDefault: true, direction: 'rtl' });
  });

  it('does not cache a failed fetch', async () => {
    const spy = vi.spyOn(systemApi, 'languages').mockRejectedValueOnce(new Error('down'));
    const first = renderHook(() => useActiveLocales());
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    spy.mockResolvedValueOnce([{ code: 'fr', name: 'French', native_name: 'Francais', direction: 'ltr', is_default: true }]);
    const second = renderHook(() => useActiveLocales());
    await waitFor(() => expect(second.result.current.locales[0].code).toBe('fr'));
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
