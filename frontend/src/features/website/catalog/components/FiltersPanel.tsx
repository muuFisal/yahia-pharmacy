import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/Input/Input'
import { Button } from '@/components/ui/Button/Button'
import { cn } from '@/lib/cn'
import type { DosageForm, ProductListQuery, StorefrontCategory, TargetGroup } from '../api/catalog.types'
import { DOSAGE_FORMS, TARGET_GROUPS } from '../hooks/useCatalogQuery'
import type { CatalogQueryState } from '../hooks/useCatalogQuery'

export const SEARCH_DEBOUNCE_MS = 350

const CHIP = 'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border'
const CHIP_ON = 'bg-primary text-white border-primary font-bold'
const CHIP_OFF = 'bg-surface text-on-surface-variant border-outline-variant/20 hover:border-primary/40'
const SECTION = 'space-y-2.5 pt-3 border-t border-outline-variant/15'
const HEADING = 'text-xs font-bold text-on-surface uppercase tracking-wider'

const toggle = <T extends string>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

/**
 * Search box: shows what the user types at once and writes it to the URL (replacing the history entry)
 * after the debounce, on Enter, on blur, or when the owner calls `flushRef` (closing the mobile sheet).
 * Unmounting only cancels the timer: it never touches the URL, so it cannot hijack a navigation. The
 * pending value is dropped when the URL value changes from outside (chip removal, reset).
 */
const SearchField: React.FC<{
  value: string
  resetCount: number
  onCommit: (value: string) => void
  flushRef?: React.MutableRefObject<(() => void) | null>
}> = ({ value, resetCount, onCommit, flushRef }) => {
  const { t } = useTranslation('products')
  const [draft, setDraft] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<string | null>(null)
  const commitRef = useRef(onCommit)
  const [seen, setSeen] = useState({ value, resetCount })

  useEffect(() => {
    commitRef.current = onCommit
  })

  const cancel = (): void => {
    clearTimeout(timer.current)
    pending.current = null
  }

  if (seen.value !== value || seen.resetCount !== resetCount) {
    setSeen({ value, resetCount })
    setDraft(null)
  }
  useEffect(cancel, [value, resetCount])
  useEffect(() => () => clearTimeout(timer.current), [])

  const flush = (): void => {
    if (pending.current === null) return
    const next = pending.current
    cancel()
    commitRef.current(next)
    setDraft(null)
  }
  useEffect(() => {
    if (!flushRef) return
    flushRef.current = flush
    return () => {
      flushRef.current = null
    }
  })

  const change = (next: string): void => {
    setDraft(next)
    pending.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      pending.current = null
      onCommit(next)
      setDraft(null)
    }, SEARCH_DEBOUNCE_MS)
  }

  return (
    <Input
      label={t('filters.searchLabel')}
      type="search"
      value={draft ?? value}
      onChange={(event) => change(event.target.value)}
      onBlur={flush}
      onKeyDown={(event) => {
        if (event.key === 'Enter') flush()
      }}
      placeholder={t('searchPlaceholder')}
      className="text-xs sm:text-sm"
    />
  )
}

/** Min/max price inputs, clamped to the facet bounds and sent as strings; committed on blur or Enter. */
const PriceRange: React.FC<{
  min?: string
  max?: string
  bounds: { min: string | null; max: string | null }
  onCommit: (min: string | undefined, max: string | undefined) => void
}> = ({ min, max, bounds, onCommit }) => {
  const { t } = useTranslation('products')
  const [minDraft, setMinDraft] = useState(min ?? '')
  const [maxDraft, setMaxDraft] = useState(max ?? '')

  const clamp = (raw: string): string | undefined => {
    const value = raw.trim()
    if (value === '' || !/^\d+(\.\d{1,2})?$/.test(value)) return undefined
    const number = Number(value)
    if (bounds.min !== null && number < Number(bounds.min)) return bounds.min
    if (bounds.max !== null && number > Number(bounds.max)) return bounds.max
    return value
  }

  const commit = (): void => {
    const nextMin = clamp(minDraft)
    const nextMax = clamp(maxDraft)
    if (nextMin !== undefined && nextMax !== undefined && Number(nextMin) > Number(nextMax)) {
      setMinDraft(min ?? '')
      setMaxDraft(max ?? '')
      return
    }
    setMinDraft(nextMin ?? '')
    setMaxDraft(nextMax ?? '')
    if (nextMin !== min || nextMax !== max) onCommit(nextMin, nextMax)
  }

  const field = (label: string, value: string, set: (v: string) => void): React.ReactNode => (
    <Input
      label={label}
      type="number"
      inputMode="decimal"
      min={bounds.min ?? undefined}
      max={bounds.max ?? undefined}
      step="0.01"
      value={value}
      onChange={(event) => set(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
      }}
      className="text-xs py-2"
    />
  )

  return (
    <div className="grid grid-cols-2 gap-2">
      {field(t('filters.minPrice'), minDraft, setMinDraft)}
      {field(t('filters.maxPrice'), maxDraft, setMaxDraft)}
    </div>
  )
}

export interface FiltersPanelProps extends Pick<CatalogQueryState, 'query' | 'setFilter' | 'setFilters' | 'reset' | 'resetCount' | 'activeCount'> {
  categories: StorefrontCategory[]
  priceBounds: { min: string | null; max: string | null } | null
  /** The category page fixes the category: its picker is not offered. */
  categoryLocked?: boolean
  /** Filled with a function that commits the pending search text immediately. */
  flushRef?: React.MutableRefObject<(() => void) | null>
}

export const FiltersPanel: React.FC<FiltersPanelProps> = ({ query, setFilter, setFilters, reset, resetCount, activeCount, categories, priceBounds, categoryLocked, flushRef }) => {
  const { t } = useTranslation('products')

  const pill = (active: boolean): string => cn(CHIP, active ? CHIP_ON : CHIP_OFF)
  const toggleDosage = (form: DosageForm): void => setFilter('dosageForms', toggle(query.dosageForms, form))
  const toggleTarget = (group: TargetGroup): void => setFilter('targetGroups', toggle(query.targetGroups, group))
  const prescriptionOptions: Array<{ value: ProductListQuery['prescription']; label: string }> = [
    { value: undefined, label: t('filters.all') },
    { value: 'otc', label: t('filters.otc') },
    { value: 'rx', label: t('filters.rx') },
  ]

  return (
    <div className="flex flex-col gap-5 text-start">
      <SearchField value={query.search ?? ''} resetCount={resetCount} flushRef={flushRef} onCommit={(value) => setFilter('search', value.trim() || undefined, { replace: true })} />

      {!categoryLocked && categories.length > 0 && (
        <div className={SECTION}>
          <h3 className={HEADING}>{t('filters.category')}</h3>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={query.category === undefined} onClick={() => setFilter('category', undefined)} className={pill(query.category === undefined)}>
              {t('filters.all')}
            </button>
            {categories.map((category) => (
              <button
                key={category.slug}
                type="button"
                aria-pressed={query.category === category.slug}
                onClick={() => setFilter('category', category.slug)}
                className={pill(query.category === category.slug)}
              >
                {category.name_display}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={SECTION}>
        <h3 className={HEADING}>{t('filters.prescription')}</h3>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-surface-container-high/40 rounded-xl">
          {prescriptionOptions.map((option) => (
            <button
              key={option.value ?? 'all'}
              type="button"
              aria-pressed={query.prescription === option.value}
              onClick={() => setFilter('prescription', option.value)}
              className={cn(
                'py-1.5 text-xs font-bold rounded-lg transition-all',
                query.prescription === option.value ? 'bg-surface dark:bg-panel text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className={SECTION}>
        <h3 className={HEADING}>{t('filters.dosageForm')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {DOSAGE_FORMS.map((form) => (
            <button key={form} type="button" aria-pressed={query.dosageForms.includes(form)} onClick={() => toggleDosage(form)} className={pill(query.dosageForms.includes(form))}>
              {t(`dosageForms.${form}`)}
            </button>
          ))}
        </div>
      </div>

      <div className={SECTION}>
        <h3 className={HEADING}>{t('filters.targetGroup')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {TARGET_GROUPS.map((group) => (
            <button key={group} type="button" aria-pressed={query.targetGroups.includes(group)} onClick={() => toggleTarget(group)} className={pill(query.targetGroups.includes(group))}>
              {t(`targetGroups.${group}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-outline-variant/15">
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={query.offers}
            onChange={(event) => setFilter('offers', event.target.checked)}
            className="w-4 h-4 rounded accent-primary border-outline-variant"
          />
          <span className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-1.5">
            <span className="material-symbols-outlined text-icon-md text-error" aria-hidden="true">local_fire_department</span>
            {t('filters.onlyOffers')}
          </span>
        </label>
      </div>

      {priceBounds && (priceBounds.min !== null || priceBounds.max !== null) && (
        <div className={SECTION}>
          <h3 className={HEADING}>{t('filters.price')}</h3>
          <PriceRange
            key={`${query.minPrice ?? ''}-${query.maxPrice ?? ''}`}
            min={query.minPrice}
            max={query.maxPrice}
            bounds={priceBounds}
            onCommit={(min, max) => setFilters({ minPrice: min, maxPrice: max })}
          />
        </div>
      )}

      {activeCount > 0 && (
        <Button
          variant="outline"
          onClick={reset}
          className="w-full gap-2 text-xs py-2 text-error border-error/20 hover:bg-error/10 hover:border-error"
        >
          <span className="material-symbols-outlined text-icon-md" aria-hidden="true">restart_alt</span>
          {t('filters.reset')} ({activeCount})
        </Button>
      )}
    </div>
  )
}

export default FiltersPanel
