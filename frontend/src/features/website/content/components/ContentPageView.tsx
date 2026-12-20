import React from 'react'
import { Card } from '@/components/ui/Card/Card'
import { SafeHtml } from '@/components/shared/SafeHtml'
import { cn } from '@/lib/cn'
import type { ContentPageData } from '../api/content.types'

// The `!` on the h2/h3 sizes: v3 let these variants beat the RTL `h1-h3` line-height rule in
// globals.css (variants came later in the stylesheet); unlayered CSS beats utilities in v4.
const PROSE = [
  'text-base leading-8 text-on-surface-variant break-words',
  '[&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-2xl! [&_h2]:font-extrabold [&_h2]:text-on-surface',
  '[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-xl! [&_h3]:font-bold [&_h3]:text-on-surface',
  '[&_h4]:mt-4 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:text-on-surface',
  '[&_p]:mb-4 [&_strong]:text-on-surface',
  '[&_ul]:mb-4 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:ps-6 [&_li]:mb-1.5',
  '[&_a]:font-semibold [&_a]:text-primary [&_a]:underline',
  '[&_blockquote]:my-4 [&_blockquote]:border-s-4 [&_blockquote]:border-primary [&_blockquote]:ps-4 [&_blockquote]:italic',
  '[&_img]:my-4 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-2xl',
  '[&_hr]:my-6 [&_hr]:border-outline-variant',
].join(' ')

interface ContentPageViewProps {
  page: ContentPageData
  /** The About page renders only the body (its heading comes from the section above it). */
  showTitle?: boolean
  className?: string
}

/** A CMS page in a readable prose card. Direction follows the document (`dir` on <html>). */
export const ContentPageView: React.FC<ContentPageViewProps> = ({ page, showTitle = true, className }) => (
  <article className={cn('max-w-3xl mx-auto px-4 py-12 md:py-16', !showTitle && 'py-6 md:py-8', className)}>
    <Card className="p-6 sm:p-10 text-start">
      {showTitle && (
        <h1 className="mb-6 font-primary text-3xl font-black text-on-surface sm:text-4xl">{page.title_display}</h1>
      )}
      <SafeHtml html={page.content_display} className={PROSE} />
    </Card>
  </article>
)

export default ContentPageView
