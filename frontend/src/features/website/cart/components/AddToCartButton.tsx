import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/cn'
import type { StorefrontProductCard } from '../../catalog/api/catalog.types'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'
import { useCart } from '../state/useCart'

const CONFIRMATION_MS = 1800

export interface AddToCartButtonProps {
  product: StorefrontProductCard
  size?: 'md' | 'lg'
  className?: string
  'data-testid'?: string
}

export const AddToCartButton: React.FC<AddToCartButtonProps> = ({ product, size = 'md', className, ...rest }) => {
  const { t } = useTranslation('cart')
  const { add } = useCart()
  const { showToast } = useToast()
  const { ordersEnabled } = useCatalogDisplay()
  const [justAdded, setJustAdded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const canOrder = product.in_stock && ordersEnabled

  const handleClick = (): void => {
    if (!canOrder) return
    if (!add(product)) return
    if (product.requires_prescription) showToast(t('prescriptionNotice'), 'info')
    setJustAdded(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setJustAdded(false), CONFIRMATION_MS)
  }

  const label = !canOrder ? t('unavailable') : justAdded ? t('added') : t('addToCart')
  const icon = !canOrder ? 'block' : justAdded ? 'check' : 'add_shopping_cart'

  return (
    <Button
      type="button"
      size={size}
      onClick={handleClick}
      disabled={!canOrder}
      aria-live="polite"
      className={cn(
        'w-full gap-2 font-bold text-xs sm:text-sm rounded-xl disabled:shadow-none',
        justAdded && 'bg-none bg-success-solid',
        className,
      )}
      {...rest}
    >
      <span className="material-symbols-outlined text-icon-lg shrink-0" aria-hidden="true">{icon}</span>
      <span className="truncate">{label}</span>
    </Button>
  )
}

export default AddToCartButton
