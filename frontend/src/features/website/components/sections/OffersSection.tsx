import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { Container } from '@/components/ui/Container/Container'
import { SectionHeader } from '@/components/ui/SectionHeader/SectionHeader'
import { Badge } from '@/components/ui/Badge/Badge'
import type { HomeCatalogSectionContent } from '@/app/context'
import { HorizontalScrollContainer } from '../common/HorizontalScrollContainer'
import { catalogApi } from '../../catalog/api/catalog.api'
import type { ProductListQuery } from '../../catalog/api/catalog.types'
import { OfferCard } from '../../catalog/components/OfferCard'
import { CatalogSectionSkeleton } from '../../catalog/components/CatalogSectionSkeleton'
import { useContentResource } from '../../content/hooks/useContentResource'

/** Neutral page size when the settings carry no `offers_section.limit`. */
const DEFAULT_LIMIT = 8

const offersQuery = (limit: number): ProductListQuery => ({
  dosageForms: [],
  targetGroups: [],
  offers: true,
  sort: 'discount',
  page: 1,
  perPage: limit,
})

const OffersContent: React.FC<{ section: HomeCatalogSectionContent }> = ({ section }) => {
  const { t, i18n } = useTranslation('home')
  const language = i18n.language
  const limit = section.limit ?? DEFAULT_LIMIT
  const load = useCallback(
    async (signal: AbortSignal) => (await catalogApi.listProducts(offersQuery(limit), signal, language)).items,
    [language, limit],
  )
  const resource = useContentResource(load)

  if (resource.status === 'loading') return <CatalogSectionSkeleton />
  if (resource.status === 'error' || resource.data.length === 0) return null

  return (
    <section className="py-12 bg-gradient-to-b from-secondary/5 via-surface to-transparent border-y border-outline-variant/15">
      <Container>
        <SectionHeader
          eyebrow={section.pill}
          title={section.title ?? t('headings.offers')}
          subtitle={section.subtitle}
          action={
            section.badge ? (
              <Badge variant="secondary" className="px-3 py-1 text-xs font-black shadow-xs animate-pulse">
                {section.badge}
              </Badge>
            ) : undefined
          }
        />
        <HorizontalScrollContainer itemGap="md" scrollAmount={360}>
          {resource.data.map((offer) => (
            <OfferCard key={offer.id} product={offer} />
          ))}
        </HorizontalScrollContainer>
      </Container>
    </section>
  )
}

export const OffersSection: React.FC = () => {
  const { settings } = useBranding()
  const section = settings?.home?.offersSection ?? { visible: true }
  if (!section.visible) return null
  return <OffersContent section={section} />
}

export default OffersSection
