import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useContentResource } from '../../content/hooks/useContentResource'
import { catalogApi } from '../api/catalog.api'
import type { CatalogFacets, StorefrontCategory } from '../api/catalog.types'

/** What the filter panel may offer; `available: null` means unknown (facets failed): the panel then offers everything. */
export interface CatalogFilterOptions {
  categories: StorefrontCategory[]
  price: CatalogFacets['price'] | null
  available: Omit<CatalogFacets, 'price'> | null
}

type Facets = Pick<CatalogFilterOptions, 'price' | 'available'>
const NO_FACETS: Facets = { price: null, available: null }

/**
 * Categories plus the facets of the current scope (the locked or selected category, else the whole catalog):
 * price bounds and only the options at least one product has, so no offered option returns an empty list.
 * The categories load once per language; the facets reload per scope and keep the previous scope's values
 * while the new ones load (no flicker). A failure only widens the panel: the list still works.
 */
export function useCatalogFacets(category?: string): CatalogFilterOptions {
  const { i18n } = useTranslation()
  const language = i18n.language

  const loadCategories = useCallback(
    (signal: AbortSignal) => catalogApi.listCategories(signal, language).catch(() => [] as StorefrontCategory[]),
    [language],
  )
  const loadFacets = useCallback(
    async (signal: AbortSignal): Promise<Facets> => {
      const facets = await catalogApi.getFacets(signal, language, category).catch(() => null)
      if (!facets) return NO_FACETS
      // A payload without the option lists (an older cached response) is "unknown", not "nothing available".
      const complete = Array.isArray(facets.dosage_forms) && Array.isArray(facets.target_groups) && Array.isArray(facets.prescription)
      return {
        price: facets.price ?? null,
        available: complete
          ? { dosage_forms: facets.dosage_forms, target_groups: facets.target_groups, prescription: facets.prescription, offers: facets.offers === true }
          : null,
      }
    },
    [language, category],
  )

  const categories = useContentResource(loadCategories)
  const facets = useContentResource(loadFacets)
  const [lastFacets, setLastFacets] = useState<Facets>(NO_FACETS)
  if (facets.status === 'ready' && facets.data !== lastFacets) setLastFacets(facets.data)

  return {
    categories: categories.status === 'ready' ? categories.data : [],
    ...(facets.status === 'ready' ? facets.data : lastFacets),
  }
}
