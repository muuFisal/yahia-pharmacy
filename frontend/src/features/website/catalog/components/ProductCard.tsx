import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { useWhatsApp } from '@/hooks/useWhatsApp'
import { Card } from '@/components/ui/Card/Card'
import { Button } from '@/components/ui/Button/Button'
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon'
import { cn } from '@/lib/cn'
import { buildOrderMessage } from '../../utils/whatsappMessages'
import type { StorefrontProductCard } from '../api/catalog.types'
import { CatalogImage } from './CatalogImage'
import { badgeLabel } from '../lib/badge'
import { useCatalogDisplay } from '../lib/useCatalogDisplay'

export interface ProductCardProps {
  product: StorefrontProductCard
  className?: string
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, className }) => {
  const { t } = useTranslation('products')
  const { brandName } = useBranding()
  const { open } = useWhatsApp()
  const { locale, currency, ordersEnabled, money } = useCatalogDisplay()

  const badge = badgeLabel(product, t)
  const canOrder = product.in_stock && ordersEnabled

  const handleOrder = (): void => {
    if (!canOrder) return
    open(buildOrderMessage(t, { brand: brandName, product, currency, locale }))
  }

  return (
    <Card
      hoverEffect
      className={cn(
        'group w-full h-full min-w-0 max-w-full flex flex-col justify-between relative overflow-hidden p-3.5 sm:p-4 rounded-2xl',
        'bg-surface dark:bg-panel border border-outline-variant/30 hover:border-primary/50 dark:hover:border-primary/50 transition-all duration-300',
        'shadow-sm hover:shadow-xl hover:shadow-primary/5',
        className,
      )}
    >
      {badge && (
        <div className="absolute top-3 start-3 z-10">
          <span
            className={cn(
              'px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-md flex items-center gap-1',
              product.is_offer ? 'bg-error shadow-error/30' : 'bg-primary shadow-primary/30',
            )}
          >
            <span>{badge}</span>
          </span>
        </div>
      )}

      <Link to={product.path} className="block" tabIndex={-1} aria-hidden="true">
        <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-subtle-surface dark:bg-subtle-surface mb-3 flex items-center justify-center p-2">
          <CatalogImage
            src={product.image_url}
            alt={product.name_display}
            className={cn(
              'w-full h-full object-cover rounded-xl transition-transform duration-500 group-hover:scale-105',
              !product.in_stock && 'opacity-60 grayscale',
            )}
            loading="lazy"
          />
        </div>
      </Link>

      <div className="flex flex-col flex-grow justify-between gap-3 text-start min-w-0">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
            <span className="text-xs font-semibold text-primary dark:text-primary-container truncate">
              {product.brand_display || product.category.name_display}
            </span>
            {product.requires_prescription && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-2xs font-bold bg-secondary/10 text-secondary border border-secondary/20">
                {t('rxChip')}
              </span>
            )}
          </div>

          <h3 className="font-bold text-on-surface text-sm sm:text-base leading-snug line-clamp-2 min-h-[2.5rem] group-hover:text-primary transition-colors">
            <Link to={product.path}>{product.name_display}</Link>
          </h3>
        </div>

        <div className="pt-3 border-t border-outline-variant/15 flex flex-col gap-2.5 min-w-0">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
              <span className="text-lg sm:text-xl font-black text-on-surface font-primary">{money(product.price)}</span>
              {product.compare_at_price && (
                <span className="text-xs text-on-surface-variant/60 line-through">{money(product.compare_at_price)}</span>
              )}
            </div>

            {product.in_stock ? (
              <span className="text-2xs text-success dark:text-success font-semibold flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-success-accent inline-block" />
                {t('inStock')}
              </span>
            ) : (
              <span className="text-2xs text-error font-semibold shrink-0">{t('outOfStock')}</span>
            )}
          </div>

          <Button
            size="md"
            onClick={handleOrder}
            disabled={!canOrder}
            className="w-full group bg-primary hover:bg-primary-container text-white shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-300 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            <WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="truncate">
              {!canOrder ? t('orderUnavailable') : product.is_offer ? t('orderOfferWhatsApp') : t('orderWhatsApp')}
            </span>
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default ProductCard
