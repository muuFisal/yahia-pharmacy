import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import { resetActiveLocalesCache } from '../../hooks/useActiveLocales'
import type { StorefrontSettings } from '../../app/context'
import { useSeo, type UseSeoOptions } from './useSeo'
import { serializeJsonLd } from './jsonLd'

const system = vi.hoisted(() => ({ languages: vi.fn(), enumOptions: vi.fn() }))
vi.mock('../../features/dashboard/api/system.api', () => ({ systemApi: system }))

const language = (code: string, ogLocale: string | null, isDefault = false) => ({
  code, name: code, native_name: code, direction: code === 'ar' ? 'rtl' : 'ltr', is_default: isDefault, og_locale: ogLocale,
})

beforeEach(() => {
  resetActiveLocalesCache()
  system.languages.mockReset()
  system.languages.mockResolvedValue([language('ar', 'ar_EG', true), language('en', 'en_US'), language('fr', 'fr_FR')])
})

const Probe = (props: UseSeoOptions): ReactElement | null => {
  useSeo(props)
  return null
}

const settings: StorefrontSettings = {
  brandName: 'Acme',
  seo: {
    titleTemplate: '%s | Acme Pharmacy',
    defaultTitle: 'Acme default',
    defaultDescription: 'Default description',
    ogImage: '/og.png',
    pages: {
      home: { title: 'Acme home', description: 'Home description' },
      faq: { title: 'Questions', description: 'Faq description' },
    },
  },
}

const meta = (selector: string) => document.head.querySelectorAll(selector)
const content = (selector: string) => meta(selector)[0]?.getAttribute('content')

afterEach(() => {
  document.head
    .querySelectorAll('meta, link[rel="canonical"], link[rel="alternate"], script[type="application/ld+json"]')
    .forEach((el) => el.remove())
  document.title = ''
})

describe('useSeo', () => {
  it('uses the home title verbatim and the page description from settings', () => {
    renderWithProviders(<Probe path="/" />, { settings })
    expect(document.title).toBe('Acme home')
    expect(content('meta[name="description"]')).toBe('Home description')
  })

  it('wraps other page titles in the template', () => {
    renderWithProviders(<Probe path="/faq" />, { settings })
    expect(document.title).toBe('Questions | Acme Pharmacy')
    expect(content('meta[property="og:title"]')).toBe('Questions | Acme Pharmacy')
  })

  it('applies the template to a plain title and uses a full title verbatim', () => {
    const { unmount } = renderWithProviders(<Probe path="/pages/x" title="Delivery" />, { settings })
    expect(document.title).toBe('Delivery | Acme Pharmacy')
    unmount()
    renderWithProviders(<Probe path="/pages/x" title="Delivery" fullTitle="Custom meta title" />, { settings })
    expect(document.title).toBe('Custom meta title')
  })

  it('falls back to the default title and the brand name when settings are thin', () => {
    renderWithProviders(<Probe path="/products" />, { settings })
    expect(document.title).toBe('Acme default | Acme Pharmacy')
    expect(content('meta[name="description"]')).toBe('Default description')
    document.title = ''
    renderWithProviders(<Probe path="/products" />, { settings: null })
    expect(document.title).toBe('Test Pharmacy')
  })

  it('writes canonical, og and twitter tags with an absolute image', () => {
    renderWithProviders(<Probe path="/pages/a b" type="article" />, { settings })
    expect(meta('link[rel="canonical"]')[0].getAttribute('href')).toBe(`${window.location.origin}/pages/a%20b`)
    expect(content('meta[property="og:type"]')).toBe('article')
    expect(content('meta[property="og:url"]')).toBe(`${window.location.origin}/pages/a%20b`)
    expect(content('meta[property="og:image"]')).toBe(`${window.location.origin}/og.png`)
    expect(content('meta[property="og:site_name"]')).toBe('Test Pharmacy')
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image')
  })

  it('never duplicates tags that already exist (server-rendered or from a previous page)', () => {
    document.head.insertAdjacentHTML('beforeend', '<meta name="description" content="server"><link rel="canonical" href="https://x.test/">')
    renderWithProviders(<Probe path="/faq" />, { settings })
    renderWithProviders(<Probe path="/" />, { settings })
    renderWithProviders(<Probe path="/faq" description="Another" />, { settings })
    expect(meta('meta[name="description"]')).toHaveLength(1)
    expect(meta('link[rel="canonical"]')).toHaveLength(1)
    expect(meta('meta[property="og:title"]')).toHaveLength(1)
  })

  it('adds robots noindex only when asked and removes the image tags when there is none', () => {
    renderWithProviders(<Probe path="/" noindex />, { settings: { ...settings, seo: { ...settings.seo!, ogImage: undefined } } })
    expect(content('meta[name="robots"]')).toBe('noindex')
    expect(meta('meta[property="og:image"]')).toHaveLength(0)
    expect(content('meta[name="twitter:card"]')).toBe('summary')
  })

  it('writes JSON-LD safely and removes it on unmount', () => {
    const { unmount } = renderWithProviders(<Probe path="/faq" jsonLd={{ name: '</script><b>&' }} />, { settings })
    const script = meta('script[type="application/ld+json"]')
    expect(script).toHaveLength(1)
    expect(script[0].textContent).not.toContain('<')
    expect(JSON.parse(script[0].textContent ?? '')).toEqual({ name: '</script><b>&' })
    unmount()
    expect(meta('script[type="application/ld+json"]')).toHaveLength(0)
  })
})

describe('useSeo hreflang and locale', () => {
  it('keeps ar and x-default pointing at the current canonical across navigations, without duplicates', () => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="alternate" hreflang="en" href="https://x.test/en">')
    const first = renderWithProviders(<Probe path="/" />, { settings })
    first.unmount()
    renderWithProviders(<Probe path="/faq" />, { settings })
    const canonical = `${window.location.origin}/faq`
    for (const lang of ['ar', 'x-default']) {
      const links = meta(`link[rel="alternate"][hreflang="${lang}"]`)
      expect(links).toHaveLength(1)
      expect(links[0].getAttribute('href')).toBe(canonical)
    }
    expect(meta('link[rel="alternate"][hreflang="en"]')).toHaveLength(0)
  })

  it('takes og:locale and its alternates from the languages table, whatever the visitor language', async () => {
    renderWithProviders(<Probe path="/" />, { settings, language: 'en' })
    await waitFor(() => expect(content('meta[property="og:locale"]')).toBe('ar_EG'))
    expect(Array.from(meta('meta[property="og:locale:alternate"]')).map((m) => m.getAttribute('content'))).toEqual([
      'en_US',
      'fr_FR',
    ])
  })

  it('uses the default language of the table for hreflang', async () => {
    system.languages.mockResolvedValue([language('en', 'en_US', true), language('ar', 'ar_EG')])
    renderWithProviders(<Probe path="/" />, { settings })
    await waitFor(() => expect(meta('link[rel="alternate"][hreflang="en"]')).toHaveLength(1))
    expect(meta('link[rel="alternate"][hreflang="ar"]')).toHaveLength(0)
    expect(content('meta[property="og:locale"]')).toBe('en_US')
  })

  it('invents no og:locale when the languages are unreachable', async () => {
    system.languages.mockRejectedValue(new Error('offline'))
    renderWithProviders(<Probe path="/" />, { settings })
    await waitFor(() => expect(system.languages).toHaveBeenCalled())
    expect(meta('meta[property="og:locale"]')).toHaveLength(0)
    expect(meta('meta[property="og:locale:alternate"]')).toHaveLength(0)
  })

  it('keeps the server-rendered og:locale tags when the languages request fails (e.g. a 429)', async () => {
    const serverTag = (property: string, value: string) => {
      const el = document.createElement('meta')
      el.setAttribute('property', property)
      el.setAttribute('content', value)
      document.head.appendChild(el)
    }
    serverTag('og:locale', 'ar_EG')
    serverTag('og:locale:alternate', 'en_US')
    system.languages.mockRejectedValue(Object.assign(new Error('Too Many Requests'), { status: 429 }))
    renderWithProviders(<Probe path="/" />, { settings })
    await waitFor(() => expect(system.languages).toHaveBeenCalled())
    await waitFor(() => expect(document.title).toBe('Acme home'))
    expect(content('meta[property="og:locale"]')).toBe('ar_EG')
    expect(Array.from(meta('meta[property="og:locale:alternate"]')).map((m) => m.getAttribute('content'))).toEqual(['en_US'])
  })

  it('keeps the server-rendered og:locale while the languages request is still pending', () => {
    const el = document.createElement('meta')
    el.setAttribute('property', 'og:locale')
    el.setAttribute('content', 'ar_EG')
    document.head.appendChild(el)
    system.languages.mockReturnValue(new Promise(() => {}))
    renderWithProviders(<Probe path="/" />, { settings })
    expect(document.title).toBe('Acme home')
    expect(content('meta[property="og:locale"]')).toBe('ar_EG')
  })

  it('describes an unknown content page with the bare default title, its own path and noindex', () => {
    renderWithProviders(<Probe path="/pages/nope" notFound title="ignored" />, { settings })
    expect(document.title).toBe('Acme default')
    expect(content('meta[name="description"]')).toBe('Default description')
    expect(content('meta[name="robots"]')).toBe('noindex')
    expect(meta('link[rel="canonical"]')[0].getAttribute('href')).toBe(`${window.location.origin}/pages/nope`)
  })

  it('lets a not-found page set its own complete tab title while staying noindex', () => {
    renderWithProviders(<Probe path="/pages/nope" notFound fullTitle="Page not found | Acme" />, { settings })
    expect(document.title).toBe('Page not found | Acme')
    expect(content('meta[property="og:title"]')).toBe('Page not found | Acme')
    expect(content('meta[name="robots"]')).toBe('noindex')
  })
})

describe('serializeJsonLd', () => {
  it('escapes angle brackets and ampersands', () => {
    expect(serializeJsonLd({ a: '</script>&' })).toBe('{"a":"\\u003c/script\\u003e\\u0026"}')
  })
})
