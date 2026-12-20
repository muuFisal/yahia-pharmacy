import React from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/EmptyState/EmptyState'
import { Button } from '@/components/ui/Button/Button'

interface CatalogErrorProps {
  onRetry: () => void
}

export const CatalogError: React.FC<CatalogErrorProps> = ({ onRetry }) => {
  const { t } = useTranslation('products')
  return (
    <div role="alert">
      <EmptyState icon="cloud_off" title={t('error.title')} description={t('error.description')}>
        <Button onClick={onRetry}>{t('error.retry')}</Button>
      </EmptyState>
    </div>
  )
}

export default CatalogError
