import React from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/EmptyState/EmptyState'
import { Button } from '@/components/ui/Button/Button'

interface CatalogEmptyProps {
  /** Shown only when there is something to reset. */
  onReset?: () => void
}

export const CatalogEmpty: React.FC<CatalogEmptyProps> = ({ onReset }) => {
  const { t } = useTranslation('products')
  return (
    <div data-testid="catalog-empty">
      <EmptyState icon="search_off" title={t('empty.title')} description={t('empty.desc')}>
        {onReset && <Button onClick={onReset}>{t('empty.action')}</Button>}
      </EmptyState>
    </div>
  )
}

export default CatalogEmpty
