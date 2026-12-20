import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { MAX_QUANTITY, MIN_QUANTITY } from '../state/cart.types'

export interface QuantityStepperProps {
  value: number
  /** Product name, used in the accessible labels. */
  name: string
  onChange: (quantity: number) => void
  className?: string
}

const stepButton =
  'w-8 h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors active:scale-90 disabled:opacity-40 disabled:pointer-events-none'

export const QuantityStepper: React.FC<QuantityStepperProps> = ({ value, name, onChange, className }) => {
  const { t } = useTranslation('cart')
  // While typing, the raw text is kept so the field can be emptied before a new number is entered.
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <div
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-outline-variant/30 bg-surface dark:bg-panel p-0.5', className)}
    >
      <button
        type="button"
        className={stepButton}
        aria-label={t('decrease', { name })}
        disabled={value <= MIN_QUANTITY}
        onClick={() => onChange(value - 1)}
      >
        <span className="material-symbols-outlined text-icon-lg" aria-hidden="true">remove</span>
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={MIN_QUANTITY}
        max={MAX_QUANTITY}
        aria-label={t('quantityOf', { name })}
        value={draft ?? String(value)}
        onChange={(event) => {
          const next = event.target.valueAsNumber
          if (!Number.isFinite(next)) {
            setDraft(event.target.value)
            return
          }
          const clamped = Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(next)))
          // Show the clamped value right away so the field never displays 150 for a stored 99.
          setDraft(clamped !== next ? String(clamped) : event.target.value)
          onChange(clamped)
        }}
        onBlur={() => setDraft(null)}
        className="w-10 text-center bg-transparent text-sm font-bold text-on-surface outline-hidden [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        className={stepButton}
        aria-label={t('increase', { name })}
        disabled={value >= MAX_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        <span className="material-symbols-outlined text-icon-lg" aria-hidden="true">add</span>
      </button>
    </div>
  )
}

export default QuantityStepper
