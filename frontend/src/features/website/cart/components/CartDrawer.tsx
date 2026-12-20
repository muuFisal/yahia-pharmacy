import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import { useCartRefresh } from '../hooks/useCartRefresh'
import { useOrdersPhone } from '../hooks/useOrdersPhone'
import { useCart } from '../state/useCart'
import { CartLineRow } from './CartLineRow'

export interface CartDrawerProps {
  open: boolean
  onClose: () => void
  /** The opener; focus returns here when the previously focused element is gone or was `body` (Safari). */
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const DrawerPanel: React.FC<{ onClose: () => void; returnFocusRef?: React.RefObject<HTMLElement | null> }> = ({ onClose, returnFocusRef }) => {
  const { t } = useTranslation('cart')
  const titleId = useId()
  const { lines, count, setQuantity, remove, acceptCurrentPrices, removeUnavailable, estimatedSubtotal } = useCart()
  const { money, ordersEnabled, ordersUnavailable, estimateNote } = useCatalogDisplay()
  const { refreshing } = useCartRefresh(true)
  const hasOrdersPhone = useOrdersPhone()() !== null
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [entered, setEntered] = useState(false)

  const hasPriceChange = lines.some((l) => l.status === 'price_changed')
  const hasUnavailable = lines.some((l) => l.status === 'unavailable')
  const needsPrescription = lines.some((l) => l.requiresPrescription)
  const orderable = ordersEnabled && hasOrdersPhone && lines.some((l) => l.status !== 'unavailable')

  // Remember what had focus, move focus in, lock page scroll; undo all three on close.
  useEffect(() => {
    const active = document.activeElement
    const trigger = active instanceof HTMLElement && active !== document.body ? active : null
    const opener = returnFocusRef?.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
      const target = trigger?.isConnected ? trigger : opener
      target?.focus()
    }
  }, [returnFocusRef])

  // Document-level keys so Escape and the Tab trap keep working after the focused control disappears.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const inside = panel.contains(active) && active !== panel
      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // A removed or disabled control drops focus to <body>: bring it back to the panel.
  useEffect(() => {
    const panel = panelRef.current
    const active = document.activeElement
    const lost = !active || !panel?.contains(active) || (active instanceof HTMLButtonElement && active.disabled)
    if (lost) panel?.focus()
  })

  return (
    <div className="fixed inset-0 z-[9998]">
      <div
        data-testid="cart-backdrop"
        className={cn('absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-xs transition-opacity duration-300', entered ? 'opacity-100' : 'opacity-0')}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'absolute inset-y-0 end-0 outline-hidden w-full max-w-md flex flex-col bg-panel dark:bg-panel shadow-2xl border-s border-outline-variant/20 transition-transform duration-300 ease-out',
          entered ? 'translate-x-0' : 'ltr:translate-x-full rtl:-translate-x-full',
        )}
      >
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-outline-variant/15">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-black text-on-surface font-primary">{t('title')}</h2>
            {count > 0 && <p className="text-xs text-on-surface-variant">{t('itemsCount', { count })}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high transition-colors active:scale-90"
          >
            <span className="material-symbols-outlined text-icon-2xl" aria-hidden="true">close</span>
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="material-symbols-outlined text-icon-2xl text-on-surface-variant/60" aria-hidden="true">shopping_cart</span>
            <p className="font-bold text-on-surface">{t('empty')}</p>
            <p className="text-sm text-on-surface-variant">{t('emptyHint')}</p>
            <Link
              to="/products"
              onClick={onClose}
              className="mt-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-container hover:text-on-primary-container transition-colors"
            >
              {t('browse')}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 flex flex-col gap-3">
              {refreshing && <p role="status" className="text-xs text-on-surface-variant">{t('refreshing')}</p>}
              <ul className="flex flex-col gap-3">
                {lines.map((line) => (
                  <CartLineRow
                    key={line.productId}
                    line={line}
                    money={money}
                    onQuantityChange={setQuantity}
                    onRemove={remove}
                    onNavigate={onClose}
                  />
                ))}
              </ul>
              {hasPriceChange && (
                <button
                  type="button"
                  onClick={acceptCurrentPrices}
                  className="self-start px-4 py-2 rounded-xl bg-warning-accent/15 text-warning-accent text-sm font-bold hover:bg-warning-accent/25 transition-colors"
                >
                  {t('updatePrices')}
                </button>
              )}
              {hasUnavailable && (
                <button
                  type="button"
                  onClick={removeUnavailable}
                  className="self-start px-4 py-2 rounded-xl bg-error/10 text-error text-sm font-bold hover:bg-error/20 transition-colors"
                >
                  {t('removeUnavailable')}
                </button>
              )}
              {needsPrescription && (
                <div data-testid="cart-rx-notice" role="note" className="rounded-2xl border border-secondary/20 bg-secondary/10 p-3">
                  <p className="text-xs text-on-surface-variant leading-relaxed">{t('prescriptionNotice')}</p>
                </div>
              )}
            </div>

            <footer className="px-4 py-3 border-t border-outline-variant/15 flex flex-col gap-3 bg-subtle-surface-faint dark:bg-subtle-surface-faint">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-on-surface-variant">{t('estimatedSubtotal')}</span>
                <span data-testid="cart-subtotal" className="text-xl font-black text-on-surface font-primary">{money(estimatedSubtotal)}</span>
              </div>
              {estimateNote && <p className="text-xs text-on-surface-variant leading-relaxed">{estimateNote}</p>}
              {ordersUnavailable && (
                <p data-testid="cart-orders-unavailable" role="note" className="text-xs font-semibold text-error">{t('ordersUnavailable')}</p>
              )}
              {!ordersEnabled && !ordersUnavailable && (
                <p data-testid="cart-orders-disabled" role="note" className="text-xs font-semibold text-error">{t('ordersDisabled')}</p>
              )}
              {ordersEnabled && !hasOrdersPhone && (
                <p data-testid="cart-no-orders-phone" role="note" className="text-xs font-semibold text-error">{t('noOrdersPhone')}</p>
              )}
              {orderable ? (
                <Link
                  to="/cart"
                  onClick={onClose}
                  className="w-full text-center px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold shadow-md shadow-primary/20 transition-all active:scale-[0.98]"
                >
                  {t('checkout')}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full text-center px-6 py-3 rounded-xl bg-primary text-on-primary font-bold opacity-50 cursor-not-allowed"
                >
                  {t('checkout')}
                </button>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  )
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ open, onClose, returnFocusRef }) =>
  open ? createPortal(<DrawerPanel onClose={onClose} returnFocusRef={returnFocusRef} />, document.body) : null

export default CartDrawer
