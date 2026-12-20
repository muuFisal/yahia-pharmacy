import React from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'

interface LoadMoreButtonProps {
  loading: boolean
  failed: boolean
  onClick: () => void
}

export const LoadMoreButton: React.FC<LoadMoreButtonProps> = ({ loading, failed, onClick }) => {
  const { t } = useTranslation('products')
  return (
    <div className="flex flex-col items-center gap-3 mt-8">
      {failed && (
        <p role="alert" className="text-sm text-error font-semibold">
          {t('error.title')}
        </p>
      )}
      <Button variant="outline" onClick={onClick} isLoading={loading} className="min-w-48">
        {failed ? t('error.retry') : loading ? t('loadingMore') : t('loadMore')}
      </Button>
    </div>
  )
}

export default LoadMoreButton
