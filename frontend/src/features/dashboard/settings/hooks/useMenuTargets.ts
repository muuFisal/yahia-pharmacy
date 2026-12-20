import { useEffect, useState } from 'react';
import { PERMISSIONS } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { categoriesApi } from '@/features/dashboard/catalog/categories/api/categories.api';
import { pagesApi } from '@/features/dashboard/content/pages/api/pages.api';

export interface MenuTarget {
  value: string;
  label: string;
}

/**
 * - `loading`: the request is in flight;
 * - `ready`: `items` is the complete list (a stored value missing from it is provably dead);
 * - `forbidden`: the admin lacks the list permission (no request is sent);
 * - `failed`: the request failed (`retry` sends it again);
 * - `incomplete`: more rows exist than one load returns, so `items` cannot prove a value dead.
 */
export type TargetStatus = 'loading' | 'ready' | 'forbidden' | 'failed' | 'incomplete';

export interface TargetList {
  status: TargetStatus;
  items: MenuTarget[];
  retry: () => void;
}

export interface MenuTargets {
  pages: TargetList;
  categories: TargetList;
}

/** The backend caps admin `per_page` at 100; published CMS pages are few. */
const PAGE_LIMIT = 100;

type Loader = () => Promise<{ items: MenuTarget[]; complete: boolean }>;

const loadPages: Loader = async () => {
  // filtered here: axios would send the boolean as "true", which Laravel's `boolean` rule rejects
  const { items, pagination } = await pagesApi.list({ status: 'active', page: 1, per_page: PAGE_LIMIT });
  return {
    items: items.filter((p) => p.is_published).map((p) => ({ value: p.slug, label: p.title })),
    complete: pagination.last_page <= 1,
  };
};

const loadCategories: Loader = async () => {
  const { items, truncated } = await categoriesApi.listAll();
  return { items: items.filter((c) => c.is_active).map((c) => ({ value: c.slug, label: c.name })), complete: !truncated };
};

function useTargetList(allowed: boolean, load: Loader): TargetList {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ status: TargetStatus; items: MenuTarget[] }>({ status: 'loading', items: [] });

  useEffect(() => {
    if (!allowed) return undefined;
    let alive = true;
    load()
      .then(({ items, complete }) => alive && setState({ status: complete ? 'ready' : 'incomplete', items }))
      .catch(() => alive && setState({ status: 'failed', items: [] }));
    return () => {
      alive = false;
    };
  }, [allowed, load, attempt]);

  const retry = () => {
    setState({ status: 'loading', items: [] });
    setAttempt((n) => n + 1);
  };
  return allowed ? { ...state, retry } : { status: 'forbidden', items: [], retry };
}

/**
 * Link targets for the menu and privacy editors: published CMS pages (slug) and active categories.
 * Each list loads only with its list permission; the backend re-validates every saved value anyway.
 */
export function useMenuTargets({ categories: wantCategories = true }: { categories?: boolean } = {}): MenuTargets {
  const { hasPermission } = usePermissions();
  const pages = useTargetList(hasPermission(PERMISSIONS.CONTENT.PAGES_LIST), loadPages);
  const categories = useTargetList(wantCategories && hasPermission(PERMISSIONS.CATALOG.CATEGORIES_LIST), loadCategories);
  return { pages, categories };
}
