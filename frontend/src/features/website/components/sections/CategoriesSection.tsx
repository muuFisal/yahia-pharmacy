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
import { CategoryCard } from '../../catalog/components/CategoryCard'
import { CatalogSectionSkeleton } from '../../catalog/components/CatalogSectionSkeleton'
import { useContentResource } from '../../content/hooks/useContentResource'

const CategoriesContent: React.FC<{ section: HomeCatalogSectionContent }> = ({ section }) => {
  const { t, i18n } = useTranslation('home')
  const language = i18n.language
  const load = useCallback((signal: AbortSignal) => catalogApi.listCategories(signal, language), [language])
  const resource = useContentResource(load)

  if (resource.status === 'loading') return <CatalogSectionSkeleton />
  // Error and empty both hide the section: the home page never shows a broken block.
  if (resource.status === 'error' || resource.data.length === 0) return null

  return (
    <section className="py-10 md:py-16">
      <Container>
        <SectionHeader
          eyebrow={section.pill}
          title={section.title ?? t('headings.categories')}
          subtitle={section.subtitle}
          action={
            <Link to="/products">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs sm:text-sm! font-bold hover:border-primary hover:text-primary dark:hover:border-primary"
              >
                <span>{t('categories.allCategories')}</span>
                <span aria-hidden="true" className="material-symbols-outlined text-icon-md rtl:rotate-180">arrow_forward</span>
              </Button>
            </Link>
          }
        />
        <div className="py-2">
          <HorizontalScrollContainer itemGap="lg" scrollAmount={300}>
            {resource.data.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </HorizontalScrollContainer>
        </div>
      </Container>
    </section>
  )
}

export const CategoriesSection: React.FC = () => {
  const { settings } = useBranding()
  const section = settings?.home?.categoriesSection ?? { visible: true }
  if (!section.visible) return null
  return <CategoriesContent section={section} />
}

export default CategoriesSection
