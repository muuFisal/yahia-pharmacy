import React from 'react'
import { useTranslation } from 'react-i18next'
import type { StorefrontCategory } from '../api/catalog.types'
import type { CatalogQueryState } from '../hooks/useCatalogQuery'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'

interface Chip {
  id: string
  label: string
  remove: () => void
}

interface ActiveFilterChipsProps extends Pick<CatalogQueryState, 'query' | 'setFilter' | 'setFilters'> {
  categories: StorefrontCategory[]
  categoryLocked?: boolean
}

export const ActiveFilterChips: React.FC<ActiveFilterChipsProps> = ({ query, setFilter, setFilters, categories, categoryLocked }) => {
  const { t } = useTranslation('products')
  const { money } = useCatalogDisplay()

  const chips: Chip[] = []
  if (!categoryLocked && query.category) {
    const name = categories.find((c) => c.slug === query.category)?.name_display ?? query.category
    chips.push({ id: 'category', label: name, remove: () => setFilter('category', undefined) })
  }
  for (const form of query.dosageForms) {
    chips.push({ id: `dosage-${form}`, label: t(`dosageForms.${form}`), remove: () => setFilter('dosageForms', query.dosageForms.filter((f) => f !== form)) })
  }
  for (const group of query.targetGroups) {
    chips.push({ id: `target-${group}`, label: t(`targetGroups.${group}`), remove: () => setFilter('targetGroups', query.targetGroups.filter((g) => g !== group)) })
  }
  if (query.prescription) {
    chips.push({ id: 'rx', label: t(`filters.${query.prescription}`), remove: () => setFilter('prescription', undefined) })
  }
  if (query.offers) chips.push({ id: 'offers', label: t('filters.onlyOffers'), remove: () => setFilter('offers', false) })
  if (query.minPrice || query.maxPrice) {
    const label = [query.minPrice && `${t('filters.minPrice')}: ${money(query.minPrice)}`, query.maxPrice && `${t('filters.maxPrice')}: ${money(query.maxPrice)}`]
      .filter(Boolean)
      .join(' · ')
    chips.push({ id: 'price', label, remove: () => setFilters({ minPrice: undefined, maxPrice: undefined }) })
  }
  if (query.search) chips.push({ id: 'search', label: `"${query.search}"`, remove: () => setFilter('search', undefined) })

  if (chips.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2 mb-4" aria-label={t('filters.activeFilters')}>
      {chips.map((chip) => (
        <li key={chip.id}>
          <button
            type="button"
            onClick={chip.remove}
            aria-label={t('removeFilter', { label: chip.label })}
            className="inline-flex items-center gap-1.5 ps-3 pe-2 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors"
          >
            <span>{chip.label}</span>
            <span className="material-symbols-outlined text-icon-md" aria-hidden="true">close</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export default ActiveFilterChips
