import React from 'react'
import { useTranslation } from 'react-i18next'
import { useCatalogFacets } from '../hooks/useCatalogFacets'
import { useCatalogQuery } from '../hooks/useCatalogQuery'
import { useProductList } from '../hooks/useProductList'
import { ActiveFilterChips } from './ActiveFilterChips'
import { CatalogEmpty } from './CatalogEmpty'
import { CatalogError } from './CatalogError'
import { FiltersPanel } from './FiltersPanel'
import { LoadMoreButton } from './LoadMoreButton'
import { MobileFiltersDrawer } from './MobileFiltersDrawer'
import { ProductGrid, ProductGridSkeleton } from './ProductGrid'
import { SortSelect } from './SortSelect'

interface CatalogBrowserProps {
  /** Category page: the list is fixed to this category slug. */
  lockedCategory?: string
}

/** Filters + sort + product list + load more, driven by the URL. Shared by the products and category pages. */
export const CatalogBrowser: React.FC<CatalogBrowserProps> = ({ lockedCategory }) => {
  const { t } = useTranslation('products')
  const catalog = useCatalogQuery(lockedCategory)
  const { query, setFilter, setFilters, reset, resetCount, activeCount } = catalog
  // Facets follow the category scope (locked on a category page, else the picked one) so no option empties the list.
  const options = useCatalogFacets(lockedCategory ?? query.category)
  const list = useProductList(query)

  const panel = {
    query,
    setFilter,
    setFilters,
    reset,
    resetCount,
    activeCount,
    categories: options.categories,
    priceBounds: options.price,
    available: options.available,
    categoryLocked: lockedCategory !== undefined,
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <aside className="hidden lg:block lg:col-span-3 sticky top-24 min-w-0 bg-surface dark:bg-panel border border-outline-variant/20 rounded-2xl p-5 shadow-xs">
        <h2 className="text-sm font-black text-on-surface mb-4">{t('filters.title')}</h2>
        <FiltersPanel {...panel} />
      </aside>

      <div className="lg:col-span-9 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <p className="text-sm text-on-surface-variant" aria-live="polite" data-testid="catalog-count">
            {list.status === 'ready' && t('itemsCount', { count: list.total })}
          </p>
          <div className="flex items-center gap-2">
            <MobileFiltersDrawer {...panel} />
            <SortSelect value={query.sort} onChange={(sort) => setFilter('sort', sort)} />
          </div>
        </div>

        <ActiveFilterChips query={query} setFilter={setFilter} setFilters={setFilters} categories={options.categories} categoryLocked={panel.categoryLocked} />

        {/* One results region with the skeleton's height (two card rows) as its floor, so going from
            loading to an empty / error state does not collapse the page and jump the footer up. */}
        <div data-testid="catalog-results" className="min-h-[41rem]">
          {list.status === 'loading' && <ProductGridSkeleton />}
          {list.status === 'error' && <CatalogError onRetry={list.retry} />}
          {list.status === 'ready' && list.items.length === 0 && <CatalogEmpty onReset={activeCount > 0 ? reset : undefined} />}
          {list.status === 'ready' && list.items.length > 0 && (
            <>
              <ProductGrid items={list.items} />
              {(list.hasMore || list.loadMoreFailed) && (
                <LoadMoreButton loading={list.loadingMore} failed={list.loadMoreFailed} onClick={list.retry} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default CatalogBrowser
