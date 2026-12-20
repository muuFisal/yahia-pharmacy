import React, { useCallback } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import NotFoundPage from '@/pages/errors/NotFoundPage'
import { Breadcrumb } from '@/components/ui/Breadcrumb/Breadcrumb'
import { Button } from '@/components/ui/Button/Button'
import { Container } from '@/components/ui/Container/Container'
import { Skeleton } from '@/components/ui/Skeleton/Skeleton'
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon'
import { useBranding } from '@/hooks/useBranding'
import { useWhatsApp } from '@/hooks/useWhatsApp'
import { useSeo } from '@/lib/seo/useSeo'
import { cn } from '@/lib/cn'
import { useContentResource } from '../../content/hooks/useContentResource'
import { buildOrderMessage } from '../../utils/whatsappMessages'
import { catalogApi } from '../api/catalog.api'
import type { StorefrontProduct } from '../api/catalog.types'
import { CatalogError } from '../components/CatalogError'
import { ProductGallery } from '../components/ProductGallery'
import { ProductCard } from '../components/ProductCard'
import { badgeLabel } from '../lib/badge'
import { productSeoOptions } from '../lib/catalogSeo'
import { useCatalogDisplay } from '../lib/useCatalogDisplay'

const Skeletons: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-8" aria-busy="true" data-testid="product-skeleton">
    <Skeleton className="aspect-square w-full rounded-3xl" />
    <div className="space-y-4">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-8 w-1/4" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-32 w-full" />
    </div>
  </div>
)

const Spec: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5 border-b border-outline-variant/15 text-sm">
    <dt className="text-on-surface-variant font-semibold">{label}</dt>
    <dd className="text-on-surface font-bold text-end">{children}</dd>
  </div>
)

const ProductView: React.FC<{ product: StorefrontProduct }> = ({ product }) => {
  const { t } = useTranslation('products')
  const { brandName } = useBranding()
  const { open } = useWhatsApp()
  const { locale, currency, ordersEnabled, money } = useCatalogDisplay()
  const canOrder = product.in_stock && ordersEnabled
  const badge = badgeLabel(product, t)

  const order = (): void => {
    if (canOrder) open(buildOrderMessage(t, { brand: brandName, product, currency, locale }))
  }

  return (
    <>
      <Breadcrumb
        items={[
          { label: t('common:nav.home'), path: '/' },
          { label: t('title'), path: '/products' },
          { label: product.category.name_display, path: `/categories/${product.category.slug}` },
          { label: product.name_display },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 mt-4">
        <ProductGallery name={product.name_display} images={[product.image_url, ...product.gallery.map((g) => g.url)]} dimmed={!product.in_stock} />

        <div className="flex flex-col gap-5 text-start min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {badge && (
              <span className={cn('px-2.5 py-1 rounded-full text-xs font-bold text-white', product.is_offer ? 'bg-error' : 'bg-primary')}>{badge}</span>
            )}
            {product.brand_display && <span className="text-sm font-semibold text-primary dark:text-primary-container">{product.brand_display}</span>}
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-primary text-on-surface leading-tight">{product.name_display}</h1>

          <Link to={`/categories/${product.category.slug}`} className="text-sm font-semibold text-on-surface-variant hover:text-primary transition-colors">
            {product.category.name_display}
          </Link>

          <div className="flex items-baseline flex-wrap gap-3">
            <span className="text-3xl font-black text-on-surface font-primary">{money(product.price)}</span>
            {product.compare_at_price && <span className="text-base text-on-surface-variant/60 line-through">{money(product.compare_at_price)}</span>}
          </div>

          {product.in_stock ? (
            <span className="text-sm text-success dark:text-success font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-success-accent inline-block" />
              {t('inStock')}
            </span>
          ) : (
            <span className="text-sm text-error font-semibold">{t('outOfStock')}</span>
          )}

          {product.requires_prescription && (
            <div data-testid="rx-notice" role="note" className="rounded-2xl border border-secondary/20 bg-secondary/10 p-4">
              <p className="text-sm font-bold text-secondary mb-1">{t('details.rxTitle')}</p>
              <p className="text-xs text-on-surface-variant leading-relaxed">{t('details.rxDesc')}</p>
            </div>
          )}

          <Button
            data-testid="order-button"
            size="lg"
            onClick={order}
            disabled={!canOrder}
            className="w-full gap-2 text-base font-bold disabled:opacity-50"
          >
            <WhatsAppIcon className="w-5 h-5 shrink-0" />
            <span>{!canOrder ? t('orderUnavailable') : product.is_offer ? t('orderOfferWhatsApp') : t('orderWhatsApp')}</span>
          </Button>

          {product.description_display && (
            <section>
              <h2 className="text-sm font-black text-on-surface mb-2">{t('details.description')}</h2>
              <p data-testid="product-description" className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-line">
                {product.description_display}
              </p>
            </section>
          )}

          <dl aria-label={t('details.specs')}>
            {product.active_ingredient_display && <Spec label={t('details.activeIngredient')}>{product.active_ingredient_display}</Spec>}
            <Spec label={t('details.dosageForm')}>{product.dosage_form.label}</Spec>
            <Spec label={t('details.targetGroup')}>{product.target_group.label}</Spec>
            <Spec label={t('details.sku')}>{product.sku}</Spec>
          </dl>
        </div>
      </div>

      {product.related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-xl md:text-2xl font-black text-on-surface mb-6">{t('details.related')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {product.related.map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/** `/products/:slug`. A hidden or unknown product answers with the themed 404 and noindex, like the server. */
export const ProductDetailsPage: React.FC = () => {
  const { i18n } = useTranslation()
  const language = i18n.language
  const { slug = '' } = useParams<{ slug: string }>()
  const { pathname } = useLocation()

  const load = useCallback((signal: AbortSignal) => catalogApi.getProduct(slug, signal, language), [slug, language])
  const resource = useContentResource(load)
  const product = resource.status === 'ready' ? resource.data : undefined
  const notFound = resource.status === 'error' && resource.error.status === 404

  useSeo({
    path: product?.path ?? pathname,
    ...productSeoOptions(product, window.location.origin),
    notFound,
  })

  if (notFound) return <NotFoundPage requestedPath={pathname} />

  return (
    <div className="min-h-screen py-6 md:py-10 bg-background text-on-surface">
      <Container className="max-w-[1200px]">
        {resource.status === 'loading' && <Skeletons />}
        {resource.status === 'error' && <CatalogError onRetry={resource.retry} />}
        {resource.status === 'ready' && <ProductView product={resource.data} />}
      </Container>
    </div>
  )
}

export default ProductDetailsPage
