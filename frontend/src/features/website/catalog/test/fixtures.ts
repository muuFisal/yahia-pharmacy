import type { PagedResult } from '../../../../types/api'
import type { StorefrontCategory, StorefrontProduct, StorefrontProductCard } from '../api/catalog.types'

export const card = (id: number, name: string, over: Partial<StorefrontProductCard> = {}): StorefrontProductCard => ({
  id, slug: `p-${id}`, sku: `P-00000${id}`, name_display: name, brand_display: null, image_url: null,
  price: '80.00', compare_at_price: null, discount_percent: null, is_offer: false, badge: null, in_stock: true,
  requires_prescription: false, category: { slug: 'pain', name_display: 'Pain relief' }, path: `/products/p-${id}`, ...over,
})

export const paged = (
  items: StorefrontProductCard[],
  current = 1,
  last = 1,
  total = items.length,
): PagedResult<StorefrontProductCard> => ({
  items,
  pagination: { total, per_page: 12, current_page: current, last_page: last },
})

export const category = (over: Partial<StorefrontCategory> = {}): StorefrontCategory => ({
  id: 1, slug: 'pain', name_display: 'Pain relief', description_display: null, image_url: null, products_count: 5,
  path: '/categories/pain', ...over,
})

export const product = (over: Partial<StorefrontProduct> = {}): StorefrontProduct => ({
  ...card(7, 'Panadol Extra', { brand_display: 'GSK', image_url: 'https://cdn.test/main.png' }),
  description_display: 'Fast relief.\nTake with water.',
  active_ingredient_display: 'Paracetamol',
  dosage_form: { value: 'tablets_capsules', label: 'Tablets and capsules' },
  target_group: { value: 'adults', label: 'Adults' },
  gallery: [
    { id: 1, url: 'https://cdn.test/main.png' },
    { id: 2, url: 'https://cdn.test/second.png' },
  ],
  related: [card(8, 'Related item', { price: '55.00' })],
  ...over,
})
