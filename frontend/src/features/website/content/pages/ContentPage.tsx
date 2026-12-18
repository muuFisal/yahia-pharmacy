import React, { useCallback } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import NotFoundPage from '@/pages/errors/NotFoundPage'
import { useSeo } from '@/lib/seo/useSeo'
import { contentApi } from '../api/content.api'
import { useContentResource } from '../hooks/useContentResource'
import { pageSeoOptions } from '../lib/pageSeo'
import { ContentPageSkeleton } from '../components/ContentPageSkeleton'
import { ContentError } from '../components/ContentError'
import { ContentPageView } from '../components/ContentPageView'

/** Storefront aliases of the system pages (the CMS slug differs from the public path). */
const SLUG_BY_ALIAS: Record<string, string> = {
  '/privacy': 'privacy-policy',
  '/returns': 'return-policy',
}

interface ContentPageProps {
  slug?: string
}

/** A published CMS page: `slug` prop, the `:slug` route param, or a system alias path. */
export const ContentPage: React.FC<ContentPageProps> = ({ slug: slugProp }) => {
  const { i18n } = useTranslation()
  const language = i18n.language
  const params = useParams<{ slug: string }>()
  const { pathname } = useLocation()
  const slug = slugProp ?? params.slug ?? SLUG_BY_ALIAS[pathname.replace(/\/+$/, '')] ?? ''

  const load = useCallback((signal: AbortSignal) => contentApi.page(slug, signal, language), [slug, language])
  const resource = useContentResource(load)
  const page = resource.status === 'ready' ? resource.data : undefined
  const notFound = resource.status === 'error' && resource.error.status === 404

  useSeo({
    path: page?.path ?? pathname,
    ...pageSeoOptions(page),
    notFound,
  })

  if (resource.status === 'loading') return <ContentPageSkeleton />
  if (notFound) return <NotFoundPage requestedPath={pathname} />
  if (resource.status === 'error') return <ContentError onRetry={resource.retry} />
  return <ContentPageView page={resource.data} />
}

export default ContentPage
