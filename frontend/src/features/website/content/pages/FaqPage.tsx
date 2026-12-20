import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/EmptyState/EmptyState'
import { useBranding } from '@/hooks/useBranding'
import { useDebounce } from '@/hooks/useDebounce'
import { useSeo } from '@/lib/seo/useSeo'
import { buildFaqJsonLd } from '@/lib/seo/jsonLd'
import { contentApi } from '../api/content.api'
import type { FaqGroup } from '../api/content.types'
import { useContentResource } from '../hooks/useContentResource'
import { matchesQuery } from '../lib/normalizeSearch'
import { ContentPageSkeleton } from '../components/ContentPageSkeleton'
import { ContentError } from '../components/ContentError'
import { FaqAccordion } from '../components/FaqAccordion'
import { FaqSearch } from '../components/FaqSearch'

const SEARCH_DELAY_MS = 250

const filterGroups = (groups: FaqGroup[], query: string): FaqGroup[] =>
  groups
    .map((group) => ({
      ...group,
      faqs: group.faqs.filter((faq) => matchesQuery(`${faq.question_display} ${faq.answer_display}`, query)),
    }))
    .filter((group) => group.faqs.length > 0)

export const FaqPage: React.FC = () => {
  const { t, i18n } = useTranslation('content')
  // The intro line is the FAQ page description from the SEO settings; hidden when it is not set.
  const intro = useBranding().settings?.seo?.pages.faq?.description
  const language = i18n.language
  const load = useCallback((signal: AbortSignal) => contentApi.faqs(signal, language), [language])
  const resource = useContentResource(load)
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query, SEARCH_DELAY_MS)

  const loaded = resource.status === 'ready' ? resource.data : undefined
  const groups = useMemo(() => loaded ?? [], [loaded])
  const visible = useMemo(() => filterGroups(groups, debouncedQuery), [groups, debouncedQuery])
  const jsonLd = useMemo(
    () =>
      buildFaqJsonLd(
        groups.flatMap((group) => group.faqs.map((faq) => ({ question: faq.question_display, answer: faq.answer_display }))),
      ),
    [groups],
  )

  useSeo({ path: '/faq', jsonLd })

  if (resource.status === 'loading') return <ContentPageSkeleton />
  if (resource.status === 'error') return <ContentError onRetry={resource.retry} />

  const searching = debouncedQuery.trim() !== ''
  const resultCount = visible.reduce((sum, group) => sum + group.faqs.length, 0)

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 md:py-16">
      <div className="mb-8 text-center">
        <h1 className="mb-3 font-primary text-3xl font-black text-on-surface sm:text-4xl">{t('faq.title')}</h1>
        {intro && <p className="mx-auto max-w-xl text-sm text-on-surface-variant sm:text-base">{intro}</p>}
      </div>

      {groups.length === 0 ? (
        <EmptyState icon="quiz" title={t('faq.emptyTitle')} description={t('faq.emptyDescription')} />
      ) : (
        <>
          <div className="mb-8">
            <FaqSearch value={query} onChange={setQuery} />
            {searching && (
              <p className="mt-2 text-xs text-on-surface-variant" role="status">
                {t('faq.resultsCount', { count: resultCount })}
              </p>
            )}
          </div>

          {visible.length === 0 ? (
            <EmptyState icon="search_off" title={t('faq.noResultsTitle')} description={t('faq.noResultsDescription')} />
          ) : (
            <div className="space-y-10">
              {visible.map((group) => (
                <section key={group.id ?? 'general'} aria-labelledby={`faq-group-${group.id ?? 'general'}`}>
                  <h2 id={`faq-group-${group.id ?? 'general'}`} className="mb-4 text-xl font-extrabold text-on-surface">
                    {group.name_display ?? t('faq.general')}
                  </h2>
                  <FaqAccordion items={group.faqs} expandAll={searching} />
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FaqPage
