import React from 'react'
import { useTranslation } from 'react-i18next'
import { Select } from '@/components/ui/Select/Select'
import { PRODUCT_SORTS } from '../hooks/useCatalogQuery'
import type { ProductSort } from '../api/catalog.types'

interface SortSelectProps {
  value: ProductSort
  onChange: (sort: ProductSort) => void
}

export const SortSelect: React.FC<SortSelectProps> = ({ value, onChange }) => {
  const { t } = useTranslation('products')
  const options = PRODUCT_SORTS.map((sort) => ({ value: sort, label: t(`sort.${sort}`) }))
  return (
    <div className="w-full sm:w-56">
      <Select
        aria-label={t('sort.label')}
        options={options}
        value={value}
        onChange={(event) => {
          const next = PRODUCT_SORTS.find((sort) => sort === event.target.value)
          if (next) onChange(next)
        }}
      />
    </div>
  )
}

export default SortSelect
