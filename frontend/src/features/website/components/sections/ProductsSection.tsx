import React, { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { Container } from '@/components/ui/Container/Container'
import { SectionHeader } from '@/components/ui/SectionHeader/SectionHeader'
import { Button } from '@/components/ui/Button/Button'
import type { HomeCatalogSectionContent } from '@/app/context'
import { HorizontalScrollContainer } from '../common/HorizontalScrollContainer'
import { catalogApi } from '../../catalog/api/catalog.api'
import type { ProductListQuery } from '../../catalog/api/catalog.types'
import { ProductCard } from '../../catalog/components/ProductCard'
import { CatalogSectionSkeleton } from '../../catalog/components/CatalogSectionSkeleton'
import { useContentResource } from '../../content/hooks/useContentResource'

const BEST_SELLERS_QUERY: ProductListQuery = {
  dosageForms: [],
  targetGroups: [],
  offers: false,
  sort: 'best_sellers',
  page: 1,
  perPage: 8,
}

const ProductsContent: React.FC<{ section: HomeCatalogSectionContent }> = ({ section }) => {
  const { t, i18n } = useTranslation('home')
  const language = i18n.language
  const load = useCallback(
    async (signal: AbortSignal) => (await catalogApi.listProducts(BEST_SELLERS_QUERY, signal, language)).items,
    [language],
  )
  const resource = useContentResource(load)

  if (resource.status === 'loading') return <CatalogSectionSkeleton />
  if (resource.status === 'error' || resource.data.length === 0) return null

  return (
    <section className="py-12 md:py-18">
      <Container>
        <SectionHeader
          eyebrow={section.pill}
          title={section.title ?? t('fallback.products.title')}
          subtitle={section.subtitle}
          action={
            <Link to="/products">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 font-bold text-xs sm:text-sm hover:border-primary hover:text-primary dark:hover:border-primary"
              >
                <span>{section.ctaLabel ?? t('fallback.products.cta')}</span>
                <span className="material-symbols-outlined text-icon-md rtl:rotate-180">arrow_forward</span>
              </Button>
            </Link>
          }
        />
        <HorizontalScrollContainer itemGap="md" scrollAmount={320}>
          {resource.data.map((product) => (
            <ProductCard key={product.id} product={product} className="shrink-0 w-[265px] sm:w-[285px] md:w-[305px]" />
          ))}
        </HorizontalScrollContainer>
      </Container>
    </section>
  )
}

export const ProductsSection: React.FC = () => {
  const { settings } = useBranding()
  const section = settings?.home?.productsSection ?? { visible: true }
  if (!section.visible) return null
  return <ProductsContent section={section} />
}

export default ProductsSection
