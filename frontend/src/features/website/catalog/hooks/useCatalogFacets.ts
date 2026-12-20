import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useContentResource } from '../../content/hooks/useContentResource'
import { catalogApi } from '../api/catalog.api'
import type { CatalogFacets, StorefrontCategory } from '../api/catalog.types'

export interface CatalogFilterOptions {
  categories: StorefrontCategory[]
  price: CatalogFacets['price'] | null
}

const NONE: CatalogFilterOptions = { categories: [], price: null }

/** Categories and price bounds for the filter UI. A failure only hides those controls: the list still works. */
export function useCatalogFacets(): CatalogFilterOptions {
  const { i18n } = useTranslation()
  const language = i18n.language
  const load = useCallback(
    async (signal: AbortSignal): Promise<CatalogFilterOptions> => {
      const [categories, facets] = await Promise.all([
        catalogApi.listCategories(signal, language).catch(() => null),
        catalogApi.getFacets(signal, language).catch(() => null),
      ])
      return { categories: categories ?? [], price: facets?.price ?? null }
    },
    [language],
  )
  const resource = useContentResource(load)
  return resource.status === 'ready' ? resource.data : NONE
}
