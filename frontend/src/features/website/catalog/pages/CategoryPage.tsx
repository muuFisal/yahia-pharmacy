import React, { useCallback } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import NotFoundPage from '@/pages/errors/NotFoundPage'
import { Breadcrumb } from '@/components/ui/Breadcrumb/Breadcrumb'
import { Container } from '@/components/ui/Container/Container'
import { Skeleton } from '@/components/ui/Skeleton/Skeleton'
import { useBranding } from '@/hooks/useBranding'
import { useSeo } from '@/lib/seo/useSeo'
import { useContentResource } from '../../content/hooks/useContentResource'
import { catalogApi } from '../api/catalog.api'
import { CatalogBrowser } from '../components/CatalogBrowser'
import { CatalogError } from '../components/CatalogError'
import { CatalogImage } from '../components/CatalogImage'
import { categorySeoOptions } from '../lib/catalogSeo'

/** `/categories/:slug`: the category header plus the shared product list locked to that category. */
export const CategoryPage: React.FC = () => {
  const { t, i18n } = useTranslation('products')
  const language = i18n.language
  const { settings } = useBranding()
  const { slug = '' } = useParams<{ slug: string }>()
  const { pathname } = useLocation()

  const load = useCallback((signal: AbortSignal) => catalogApi.getCategory(slug, signal, language), [slug, language])
  const resource = useContentResource(load)
  const category = resource.status === 'ready' ? resource.data : undefined
  const notFound = resource.status === 'error' && resource.error.status === 404

  useSeo({
    path: category?.path ?? pathname,
    ...categorySeoOptions(category, window.location.origin, {
      home: settings?.seo?.pages.home?.title ?? t('common:nav.home'),
      products: settings?.seo?.pages.products?.title ?? t('title'),
      fallbackDescription: settings?.seo?.pages.products?.description,
    }),
    notFound,
  })

  if (notFound) return <NotFoundPage requestedPath={pathname} />

  return (
    <div className="min-h-screen py-6 md:py-10 bg-background text-on-surface">
      <Container className="max-w-[1400px]">
        {resource.status === 'loading' && (
          <div aria-busy="true" data-testid="category-skeleton" className="space-y-4">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        )}
        {resource.status === 'error' && <CatalogError onRetry={resource.retry} />}
        {resource.status === 'ready' && (
          <>
            <Breadcrumb items={[{ label: t('common:nav.home'), path: '/' }, { label: t('title'), path: '/products' }, { label: resource.data.name_display }]} />
            <header className="mb-8 flex items-center gap-4 text-start">
              {resource.data.image_url && (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden shrink-0 border border-outline-variant/20 bg-subtle-surface dark:bg-subtle-surface flex items-center justify-center">
                  <CatalogImage src={resource.data.image_url} alt="" className="w-full h-full object-cover" icon="category" />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-primary text-on-surface mb-1">{resource.data.name_display}</h1>
                {resource.data.description_display && (
                  <p className="text-xs sm:text-sm text-on-surface-variant max-w-2xl leading-relaxed whitespace-pre-line">{resource.data.description_display}</p>
                )}
                <p className="text-xs font-bold text-primary mt-1">{t('category.productsCount', { count: resource.data.products_count })}</p>
              </div>
            </header>
            <CatalogBrowser lockedCategory={slug} />
          </>
        )}
      </Container>
    </div>
  )
}

export default CategoryPage
