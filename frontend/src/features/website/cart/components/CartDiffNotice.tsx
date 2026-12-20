import React from 'react'
import { useTranslation } from 'react-i18next'

export interface CartDiffNoticeProps {
  hasPriceChange: boolean
  hasUnavailable: boolean
  onAcceptPrices: () => void
  onRemoveUnavailable: () => void
}

/** Explains what changed since the visitor built the cart and offers the one-click fix for each kind. */
export const CartDiffNotice: React.FC<CartDiffNoticeProps> = ({ hasPriceChange, hasUnavailable, onAcceptPrices, onRemoveUnavailable }) => {
  const { t } = useTranslation('cart')
  if (!hasPriceChange && !hasUnavailable) return null
  return (
    <div role="alert" className="rounded-2xl border border-warning-accent/30 bg-warning-accent/10 p-4 flex flex-col gap-3">
      {hasPriceChange && <p className="text-sm font-semibold text-on-surface">{t('diff.priceChanged')}</p>}
      {hasUnavailable && <p className="text-sm font-semibold text-on-surface">{t('diff.unavailable')}</p>}
      <div className="flex flex-wrap gap-2">
        {hasPriceChange && (
          <button
            type="button"
            onClick={onAcceptPrices}
            className="px-4 py-2 rounded-xl bg-warning-accent/15 text-warning-accent text-sm font-bold hover:bg-warning-accent/25 transition-colors"
          >
            {t('updatePrices')}
          </button>
        )}
        {hasUnavailable && (
          <button
            type="button"
            onClick={onRemoveUnavailable}
            className="px-4 py-2 rounded-xl bg-error/10 text-error text-sm font-bold hover:bg-error/20 transition-colors"
          >
            {t('removeUnavailable')}
          </button>
        )}
      </div>
    </div>
  )
}

export default CartDiffNotice
