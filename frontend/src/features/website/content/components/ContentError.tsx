import React from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/EmptyState/EmptyState'
import { Button } from '@/components/ui/Button/Button'

interface ContentErrorProps {
  onRetry: () => void
}

/** Load failure for a storefront content screen, with a retry action. */
export const ContentError: React.FC<ContentErrorProps> = ({ onRetry }) => {
  const { t } = useTranslation('content')
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 md:py-16" role="alert">
      <EmptyState icon="cloud_off" title={t('error.title')} description={t('error.description')}>
        <Button onClick={onRetry}>{t('error.retry')}</Button>
      </EmptyState>
    </div>
  )
}

export default ContentError
