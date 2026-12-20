import { useCallback } from 'react'
import { readCachedOrdersWhatsappPhone } from '@/app/providers/settingsCache'
import { useBranding } from '@/hooks/useBranding'
import { useWhatsApp } from '@/hooks/useWhatsApp'
import { extractWhatsAppPhone } from '@/lib/whatsapp'
import { useCatalogDisplay } from '@/hooks/useCatalogDisplay'

/**
 * Resolves the WhatsApp number an order is sent to: the order's own number, live orders phone, the offline cache,
 * then the social/env fallbacks. `null` means the customer cannot send the order, so ordering must be unavailable.
 */
export const useOrdersPhone = (): ((fromOrder?: string | null) => string | null) => {
  const { settings } = useBranding()
  const { phone: fallbackPhone } = useWhatsApp()
  const { locale } = useCatalogDisplay()
  const livePhone = settings?.ordersWhatsappPhone

  return useCallback(
    (fromOrder?: string | null): string | null =>
      extractWhatsAppPhone(fromOrder) ??
      extractWhatsAppPhone(livePhone) ??
      extractWhatsAppPhone(readCachedOrdersWhatsappPhone(locale)) ??
      fallbackPhone,
    [livePhone, locale, fallbackPhone],
  )
}
