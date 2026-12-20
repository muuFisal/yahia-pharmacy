import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { formatCents, multiplyCents, parseCents } from '@/lib/money/cents'
import { CatalogImage } from '../../catalog/components/CatalogImage'
import type { CartLine } from '../state/cart.types'
import { QuantityStepper } from './QuantityStepper'

export interface CartLineRowProps {
  line: CartLine
  money: (amount: string) => string
  onQuantityChange: (productId: number, quantity: number) => void
  onRemove: (productId: number) => void
  /** Called when the visitor follows the product link (the drawer closes itself). */
  onNavigate?: () => void
}

export const CartLineRow: React.FC<CartLineRowProps> = ({ line, money, onQuantityChange, onRemove, onNavigate }) => {
  const { t } = useTranslation('cart')
  const unavailable = line.status === 'unavailable'
  const lineTotal = formatCents(multiplyCents(parseCents(line.expectedUnitPrice) ?? 0, line.quantity))

  return (
    <li
      data-testid={`cart-line-${line.productId}`}
      className={cn(
        'flex gap-3 rounded-2xl border border-outline-variant/30 bg-surface dark:bg-panel p-3',
        unavailable && 'opacity-80 border-outline-variant',
      )}
    >
      <Link to={`/products/${line.slug}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true" className="shrink-0">
        <div className="w-16 h-16 rounded-xl overflow-hidden bg-subtle-surface dark:bg-subtle-surface flex items-center justify-center">
          <CatalogImage
            src={line.imageUrl}
            alt=""
            className={cn('w-full h-full object-cover', unavailable && 'grayscale')}
            loading="lazy"
          />
        </div>
      </Link>

      <div className="flex-1 min-w-0 flex flex-col gap-1.5 text-start">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/products/${line.slug}`}
              onClick={onNavigate}
              className="block text-sm font-bold text-on-surface leading-snug line-clamp-2 hover:text-primary transition-colors"
            >
              {line.name}
            </Link>
            {line.requiresPrescription && (
              <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-2xs font-bold bg-secondary/10 text-secondary border border-secondary/20">
                {t('rxChip')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onRemove(line.productId)}
            aria-label={t('remove', { name: line.name })}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-error/10 hover:text-error transition-colors active:scale-90"
          >
            <span className="material-symbols-outlined text-icon-lg" aria-hidden="true">delete</span>
          </button>
        </div>

        {unavailable && (
          <p role="status" className="text-xs font-semibold text-error">
            {line.unavailableReason === 'out_of_stock' ? t('status.outOfStock') : t('status.hidden')}
          </p>
        )}

        {line.status === 'price_changed' && line.currentUnitPrice !== undefined && (
          <p role="status" className="text-xs font-semibold text-warning-accent">
            {t('priceChanged', { old: money(line.expectedUnitPrice), current: money(line.currentUnitPrice) })}
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          {unavailable ? (
            <span className="text-xs text-on-surface-variant">{money(line.expectedUnitPrice)}</span>
          ) : (
            <>
              <QuantityStepper
                value={line.quantity}
                name={line.name}
                onChange={(quantity) => onQuantityChange(line.productId, quantity)}
              />
              <span className="text-sm font-black text-on-surface font-primary" title={t('lineTotal')}>{money(lineTotal)}</span>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

export default CartLineRow
