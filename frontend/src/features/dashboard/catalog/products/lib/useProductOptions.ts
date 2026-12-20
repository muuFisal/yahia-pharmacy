import { useEffect, useState } from 'react';
import { systemApi, type EnumOption } from '@/features/dashboard/api/system.api';
import { categoriesApi } from '../../categories/api/categories.api';

export interface SelectOption {
  value: string;
  label: string;
}

/** Localized options of a backend enum; a failed load leaves the list empty (the backend still validates). */
export function useEnumOptions(name: string): EnumOption[] {
  const [options, setOptions] = useState<EnumOption[]>([]);
  useEffect(() => {
    let alive = true;
    systemApi.enumOptions(name).then((rows) => alive && setOptions(rows)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [name]);
  return options;
}

export interface CategoryOptionsState {
  options: SelectOption[];
  truncated: boolean;
  loaded: boolean;
  /** The load failed (e.g. missing permission): the select would be empty, so the UI says why. */
  error: boolean;
}

/** Every non-trashed category as select options; `truncated` means more exist than the page cap loads. */
export function useCategoryOptions(): CategoryOptionsState {
  const [state, setState] = useState<CategoryOptionsState>({ options: [], truncated: false, loaded: false, error: false });
  useEffect(() => {
    let alive = true;
    categoriesApi
      .listAll()
      .then(({ items, truncated }) => alive && setState({ options: items.map((c) => ({ value: String(c.id), label: c.name })), truncated, loaded: true, error: false }))
      .catch(() => alive && setState((prev) => ({ ...prev, error: true })));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
