import React, { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import { useCart } from '../state/useCart'
import { CartDrawer } from './CartDrawer'

/** Navbar cart button with the unit-count badge (99+). Opens the drawer. */
export const CartIcon: React.FC = () => {
  const { t } = useTranslation('cart')
  const { count } = useCart()
  const { ordersEnabled } = useCatalogDisplay()
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])

  if (!ordersEnabled && count === 0) return null

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={count > 0 ? t('openWithCount', { count }) : t('open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-surface-container hover:text-primary transition-colors active:scale-90"
      >
        <span className="material-symbols-outlined text-icon-2xl" aria-hidden="true">shopping_cart</span>
        {count > 0 && (
          <span
            data-testid="cart-badge"
            aria-hidden="true"
            className="absolute -top-0.5 -end-0.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-primary text-on-primary text-3xs font-black flex items-center justify-center shadow-md"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      <CartDrawer open={open} onClose={close} returnFocusRef={buttonRef} />
    </>
  )
}

export default CartIcon
