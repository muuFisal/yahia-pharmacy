import type { UseSeoOptions } from '@/lib/seo/useSeo'
import type { StorefrontCategory, StorefrontProduct } from '../api/catalog.types'

const DESCRIPTION_LIMIT = 160

const plain = (value: string | null | undefined): string => (value ?? '').replace(/\s+/g, ' ').trim()

/** Like the server's Str::limit(text, 160, ''): by characters (code points), then trailing space trimmed. */
const limit = (value: string): string => Array.from(value).slice(0, DESCRIPTION_LIMIT).join('').trimEnd()

const absolute = (url: string | null | undefined, origin: string): string | undefined => {
  if (!url) return undefined
  try {
    return new URL(url, origin).toString()
  } catch {
    return undefined
  }
}

const absolutePath = (path: string, origin: string): string => origin + path.split('/').map(encodeURIComponent).join('/')

type CatalogSeo = Pick<UseSeoOptions, 'title' | 'description' | 'image' | 'type' | 'jsonLd'>

/**
 * Product head values, mirroring the server SeoMetaResolver (title, description, image, Product JSON-LD).
 * The Offer needs a currency: it comes from `platform.currency_code` and is left out when that is not set.
 */
export function productSeoOptions(product: StorefrontProduct | undefined, origin: string, currencyCode?: string): CatalogSeo {
  if (!product) return {}
  const description =
    limit(plain(product.description_display)) || `${product.name_display} – ${product.category.name_display}`.trim()
  const images = [...new Set([product.image_url, ...product.gallery.map((g) => g.url)].map((u) => absolute(u, origin)).filter((u): u is string => Boolean(u)))]
  const brand = plain(product.brand_display)
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name_display,
    ...(images.length > 0 ? { image: images } : {}),
    description,
    sku: product.sku,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    category: product.category.name_display,
    ...(currencyCode
      ? {
          offers: {
            '@type': 'Offer',
            price: product.price,
            priceCurrency: currencyCode,
            availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            url: absolutePath(product.path, origin),
          },
        }
      : {}),
  }
  return { title: product.name_display, description, image: images[0], type: 'product', jsonLd }
}

/** Category head values with the server's BreadcrumbList JSON-LD. */
export function categorySeoOptions(
  category: StorefrontCategory | undefined,
  origin: string,
  labels: { home: string; products: string; fallbackDescription?: string },
): CatalogSeo {
  if (!category) return {}
  const canonical = absolutePath(category.path, origin)
  return {
    title: category.name_display,
    description: limit(plain(category.description_display)) || labels.fallbackDescription,
    image: absolute(category.image_url, origin),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: labels.home, item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: labels.products, item: `${origin}/products` },
        { '@type': 'ListItem', position: 3, name: category.name_display, item: canonical },
      ],
    },
  }
}
