import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { formatMoney } from '@/lib/money/money'

export interface CatalogDisplay {
  locale: string
  /** Currency label from the settings (label, then ISO code); empty when neither is set, so only the amount shows. */
  currency: string
  /**
   * Fails closed like the backend: only `orders_enabled === true` turns ordering on. A missing flag (never set,
   * settings API down, settings not loaded yet) means ordering is off.
   */
  ordersEnabled: boolean
  /**
   * The shop's orders decision is unknown (settings not loaded / API down, or the flag missing): ordering is off
   * (fail closed) but the UI must not claim the shop paused it, so it says "unavailable right now" instead.
   */
  ordersUnavailable: boolean
  /** In-stock wording: `platform.stock_label`, else the neutral interface label. */
  stockLabel: string
  /** `platform.estimate_note`; undefined hides the note. */
  estimateNote?: string
  money: (amount: string) => string
}

/** Currency, stock wording, locale and the orders switch for catalog UI, all from the storefront settings. */
export function useCatalogDisplay(): CatalogDisplay {
  const { t, i18n } = useTranslation()
  const { settings } = useBranding()
  const locale = i18n.language === 'en' ? 'en' : 'ar'
  const currency = settings?.currencyLabel ?? settings?.currencyCode ?? ''
  return {
    locale,
    currency,
    ordersEnabled: settings?.ordersEnabled === true,
    ordersUnavailable: typeof settings?.ordersEnabled !== 'boolean',
    stockLabel: settings?.stockLabel ?? t('products:inStock'),
    estimateNote: settings?.estimateNote,
    money: (amount: string) => formatMoney(amount, currency, locale),
  }
}
