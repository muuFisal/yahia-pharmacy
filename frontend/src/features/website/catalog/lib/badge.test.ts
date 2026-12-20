import { describe, expect, it } from 'vitest'
import i18n from '../../../../lib/i18n'
import { badgeLabel } from './badge'
import type { StorefrontProductCard } from '../api/catalog.types'

const card = (over: Partial<StorefrontProductCard>): StorefrontProductCard => ({
  id: 1, slug: 'p', sku: 'P-000001', name_display: 'P', brand_display: null, image_url: null,
  price: '10.00', compare_at_price: null, discount_percent: null, is_offer: false, badge: null,
  in_stock: true, requires_prescription: false, category: { slug: 'c', name_display: 'C' }, path: '/products/p',
  ...over,
})

describe('badgeLabel', () => {
  const t = i18n.getFixedT('en')

  it('prefers the discount over best seller and new', () => {
    const label = badgeLabel(card({ is_offer: true, discount_percent: 20, badge: 'best_seller' }), t)
    expect(label).toBe(t('products:badge.discount', { percent: 20 }))
    expect(label).toContain('20')
  })

  it('labels an offer whose discount rounds to 0% as an offer (never 0% OFF, never no badge)', () => {
    expect(badgeLabel(card({ is_offer: true, discount_percent: 0, compare_at_price: '10.04' }), t)).toBe(t('products:badge.offer'))
    expect(badgeLabel(card({ is_offer: true, discount_percent: null, badge: 'new' }), t)).toBe(t('products:badge.offer'))
  })

  it('prefers best seller over new', () => {
    expect(badgeLabel(card({ badge: 'best_seller' }), t)).toBe(t('products:badge.bestSeller'))
    expect(badgeLabel(card({ badge: 'new' }), t)).toBe(t('products:badge.new'))
  })

  it('returns null without a badge', () => {
    expect(badgeLabel(card({}), t)).toBeNull()
  })
})
