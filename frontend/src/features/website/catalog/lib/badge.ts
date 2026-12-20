import type { TFunction } from 'i18next'
import type { StorefrontProductCard } from '../api/catalog.types'

/** Priority: discount, best seller, new. The label is rendered with t(); the API only sends the key. */
export function badgeLabel(card: StorefrontProductCard, t: TFunction): string | null {
  if (card.is_offer) {
    // A tiny discount can round to 0%: the struck price still shows, so label it as an offer, never "0% OFF".
    return card.discount_percent
      ? t('products:badge.discount', { percent: card.discount_percent })
      : t('products:badge.offer')
  }
  if (card.badge === 'best_seller') return t('products:badge.bestSeller')
  if (card.badge === 'new') return t('products:badge.new')
  return null
}
