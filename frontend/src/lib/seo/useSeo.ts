import { useEffect } from 'react'
import { useBranding } from '@/hooks/useBranding'
import { useActiveLocales, type LocaleInfo } from '@/hooks/useActiveLocales'
import type { StorefrontSettings } from '@/app/context'
import { serializeJsonLd } from './jsonLd'

export interface UseSeoOptions {
  /** Plain page title: goes through the settings title template. */
  title?: string
  /** Complete title used verbatim (a CMS meta title that already carries the brand). Wins over `title`. */
  fullTitle?: string
  description?: string
  image?: string | null
  /** Site path of the page (`/faq`); builds the canonical URL and picks the `seo.pages_display` entry. */
  path: string
  type?: 'website' | 'article' | 'product'
  noindex?: boolean
  /**
   * Unknown content page: bare default title/description, the requested path as canonical, and noindex.
   * A `fullTitle` (e.g. the localized "page not found" tab title) still wins over the bare default title.
   */
  notFound?: boolean
  jsonLd?: object | null
}

const PAGE_KEYS: Record<string, string> = { '/': 'home', '/products': 'products', '/about': 'about', '/contact': 'contact', '/faq': 'faq' }
const JSON_LD_ATTR = 'data-seo-json-ld'

const filled = (value: string | null | undefined): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

const normalizePath = (path: string): string => {
  const clean = `/${path.split(/[?#]/)[0].split('/').filter(Boolean).join('/')}`
  return clean
}

function applyTemplate(template: string | undefined, title: string): string {
  return template && template.includes('%s') ? template.split('%s').join(title) : title
}

export interface ResolvedSeo {
  title: string
  description: string
  image: string | undefined
  canonical: string
}

/** Same rules as the backend SeoMetaResolver, so the SPA and the server-rendered head agree. */
export function resolveSeo(
  settings: StorefrontSettings | null,
  brandName: string,
  options: UseSeoOptions,
  origin: string,
): ResolvedSeo {
  const seo = settings?.seo
  const path = normalizePath(options.path)
  const entry = options.notFound ? {} : (seo?.pages[PAGE_KEYS[path] ?? ''] ?? {})
  const defaultTitle = filled(seo?.defaultTitle) ?? brandName

  let title: string
  const fullTitle = filled(options.fullTitle)
  if (fullTitle) {
    title = fullTitle
  } else if (options.notFound) {
    title = defaultTitle
  } else {
    const plain = filled(options.title) ?? filled(entry.title) ?? defaultTitle
    // Home keeps its own title verbatim; every other page is wrapped by the template.
    title = path === '/' && !filled(options.title) ? plain : applyTemplate(seo?.titleTemplate, plain)
  }

  const image = filled(options.image) ?? filled(seo?.ogImage)
  return {
    title,
    description: options.notFound
      ? (filled(seo?.defaultDescription) ?? '')
      : (filled(options.description) ?? filled(entry.description) ?? filled(seo?.defaultDescription) ?? ''),
    image: image ? new URL(image, origin).toString() : undefined,
    canonical: origin + path.split('/').map(encodeURIComponent).join('/'),
  }
}

function upsertTag(selector: string, create: () => HTMLElement, attr: string, value: string): void {
  let el = document.head.querySelector<HTMLElement>(selector)
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

function removeTag(selector: string): void {
  document.head.querySelectorAll(selector).forEach((el) => el.remove())
}

function setMeta(kind: 'name' | 'property', name: string, content: string | undefined): void {
  const selector = `meta[${kind}="${name}"]`
  if (!content) {
    removeTag(selector)
    return
  }
  upsertTag(
    selector,
    () => {
      const el = document.createElement('meta')
      el.setAttribute(kind, name)
      return el
    },
    'content',
    content,
  )
}

/**
 * Like the server head: the page is described in the default language of the languages table, and its
 * `og:locale` / alternates come from that table. Unknown values are left out, never invented.
 */
export function resolveLocaleTags(locales: LocaleInfo[]): { hreflang: string; ogLocale?: string; ogAlternates: string[] } {
  const primary = locales.find((locale) => locale.isDefault) ?? locales[0]
  return {
    hreflang: primary?.code ?? 'x-default',
    ogLocale: primary?.ogLocale,
    ogAlternates: locales
      .filter((locale) => locale !== primary)
      .map((locale) => locale.ogLocale)
      .filter((value): value is string => Boolean(value)),
  }
}

function setOgLocales(ogLocale: string | undefined, alternates: string[]): void {
  setMeta('property', 'og:locale', ogLocale)
  removeTag('meta[property="og:locale:alternate"]')
  for (const alternate of alternates) {
    const el = document.createElement('meta')
    el.setAttribute('property', 'og:locale:alternate')
    el.setAttribute('content', alternate)
    document.head.appendChild(el)
  }
}

/** `hreflang` alternates: the default language and x-default point at the canonical URL; any other alternate is removed. */
function setHreflang(canonical: string, defaultHreflang: string): void {
  removeTag(`link[rel="alternate"][hreflang]:not([hreflang="${defaultHreflang}"]):not([hreflang="x-default"])`)
  for (const hreflang of [...new Set([defaultHreflang, 'x-default'])]) {
    upsertTag(
      `link[rel="alternate"][hreflang="${hreflang}"]`,
      () => {
        const el = document.createElement('link')
        el.setAttribute('rel', 'alternate')
        el.setAttribute('hreflang', hreflang)
        return el
      },
      'href',
      canonical,
    )
  }
}

/** Writes the document head for a storefront page: title, description, canonical, Open Graph, Twitter, robots and JSON-LD. */
export function useSeo(options: UseSeoOptions): void {
  const { settings, brandName } = useBranding()
  const { locales } = useActiveLocales()
  const localeTags = resolveLocaleTags(locales)
  const { hreflang, ogLocale } = localeTags
  const ogAlternates = localeTags.ogAlternates.join('|')
  const { title, fullTitle, description, image, path, type = 'website', notFound = false, jsonLd = null } = options
  const noindex = options.noindex === true || notFound
  const jsonLdText = jsonLd ? serializeJsonLd(jsonLd) : null
  
  useEffect(() => {
    const resolved = resolveSeo(settings, brandName, { title, fullTitle, description, image, path, notFound }, window.location.origin)
    document.title = resolved.title
    setMeta('name', 'description', resolved.description)
    upsertTag(
      'link[rel="canonical"]',
      () => {
        const el = document.createElement('link')
        el.setAttribute('rel', 'canonical')
        return el
      },
      'href',
      resolved.canonical,
    )
    setMeta('name', 'robots', noindex ? 'noindex' : undefined)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:title', resolved.title)
    setMeta('property', 'og:description', resolved.description)
    setMeta('property', 'og:url', resolved.canonical)
    setMeta('property', 'og:image', resolved.image)
    setMeta('property', 'og:site_name', brandName)
    // Only a known og:locale (from the languages table) replaces the server-rendered tags. While the languages
    // request is pending, or when it failed (offline, a 429 on a shared mobile IP), the server's tags stay.
    if (ogLocale) setOgLocales(ogLocale, ogAlternates ? ogAlternates.split('|') : [])
    setHreflang(resolved.canonical, hreflang)
    setMeta('name', 'twitter:card', resolved.image ? 'summary_large_image' : 'summary')
    setMeta('name', 'twitter:title', resolved.title)
    setMeta('name', 'twitter:description', resolved.description)
    setMeta('name', 'twitter:image', resolved.image)
  }, [settings, brandName, title, fullTitle, description, image, path, type, noindex, notFound, hreflang, ogLocale, ogAlternates])

  useEffect(() => {
    // The server-rendered JSON-LD (if any) is replaced by ours so the page never carries two.
    if (!jsonLdText) return
    removeTag('script[type="application/ld+json"]')
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute(JSON_LD_ATTR, '')
    script.textContent = jsonLdText
    document.head.appendChild(script)
    return () => script.remove()
  }, [jsonLdText])
}

export default useSeo
