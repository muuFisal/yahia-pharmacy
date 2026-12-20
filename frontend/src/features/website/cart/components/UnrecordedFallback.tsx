import React from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'

export interface UnrecordedFallbackProps {
  onRetry: () => void
  onSendAnyway: () => void
  retrying: boolean
  /** True after the visitor tried "send anyway" with no WhatsApp number to send to. */
  missingPhone: boolean
}

/** Shown when we cannot tell whether the order reached the server: the cart is intact and WhatsApp is the safety net. */
export const UnrecordedFallback: React.FC<UnrecordedFallbackProps> = ({ onRetry, onSendAnyway, retrying, missingPhone }) => {
  const { t } = useTranslation('cart')
  return (
    <div role="alert" className="rounded-2xl border border-error bg-error/10 p-4 flex flex-col gap-3">
      <h2 className="text-base font-black text-error font-primary">{t('unrecorded.title')}</h2>
      <p className="text-sm text-on-surface leading-relaxed">{t('unrecorded.body')}</p>
      {missingPhone && <p className="text-sm font-semibold text-error">{t('unrecorded.noPhone')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={onRetry} disabled={retrying}>{t('unrecorded.retry')}</Button>
        <Button type="button" size="sm" variant="outline" onClick={onSendAnyway}>{t('unrecorded.sendAnyway')}</Button>
      </div>
    </div>
  )
}

export default UnrecordedFallback
