import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'
import { formatMoney } from '@/lib/money/money'

export interface CatalogDisplay {
  locale: string
  currency: string
  /** `orders_enabled === false` switches ordering off; a missing flag keeps it on. */
  ordersEnabled: boolean
  money: (amount: string) => string
}

/** Currency label, locale and the orders switch for catalog UI, all from the storefront settings. */
export function useCatalogDisplay(): CatalogDisplay {
  const { t, i18n } = useTranslation()
  const { settings } = useBranding()
  const locale = i18n.language === 'en' ? 'en' : 'ar'
  const currency = settings?.currencyLabel ?? t('common:currency')
  return {
    locale,
    currency,
    ordersEnabled: settings?.ordersEnabled !== false,
    money: (amount: string) => formatMoney(amount, currency, locale),
  }
}
