import type { UseSeoOptions } from '@/lib/seo/useSeo'
import type { ContentPageData } from '../api/content.types'

const DESCRIPTION_LIMIT = 160

/** Plain text of CMS HTML via an inert document (nothing is executed or fetched). */
function plainText(html: string): string {
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  return text.replace(/\s+/g, ' ').trim()
}

const filled = (value: string | null | undefined): string | undefined =>
  value && value.trim() !== '' ? value.trim() : undefined

/**
 * SEO fields of a CMS page, mirroring the server: an explicit meta title is used verbatim, a plain
 * title goes through the template, and the description falls back to the start of the body text.
 */
export function pageSeoOptions(page: ContentPageData | undefined): Pick<UseSeoOptions, 'title' | 'fullTitle' | 'description' | 'image' | 'type'> {
  if (!page) return {}
  return {
    fullTitle: filled(page.meta_title_display),
    title: page.title_display,
    description: filled(page.meta_description_display) ?? filled(plainText(page.content_display).slice(0, DESCRIPTION_LIMIT)),
    image: page.og_image_url,
    type: 'article',
  }
}
