import type { TFunction } from 'i18next'
import type { StorefrontProductCard } from '../api/catalog.types'

/** Priority: discount, best seller, new. The label is rendered with t(); the API only sends the key. */
export function badgeLabel(card: StorefrontProductCard, t: TFunction): string | null {
  if (card.is_offer && card.discount_percent) {
    return t('products:badge.discount', { percent: card.discount_percent })
  }
  if (card.badge === 'best_seller') return t('products:badge.bestSeller')
  if (card.badge === 'new') return t('products:badge.new')
  return null
}
