import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { env } from '../lib/env'
import { buildWhatsAppUrl, extractWhatsAppPhone } from '../lib/whatsapp'
import { useBranding } from './useBranding'
import { useToast } from './useToast'

export interface UseWhatsAppResult {
  phone: string | null
  isAvailable: boolean
  open: (text: string) => void
}

/** Orders WhatsApp number: backend orders phone -> backend social WhatsApp (phone only) -> env fallback. */
export function useWhatsApp(): UseWhatsAppResult {
  const { settings } = useBranding()
  const { showToast } = useToast()
  const { t } = useTranslation()

  const phone = useMemo(
    () =>
      extractWhatsAppPhone(settings?.ordersWhatsappPhone) ??
      extractWhatsAppPhone(settings?.socialLinks?.whatsapp) ??
      extractWhatsAppPhone(env.WHATSAPP_PHONE),
    [settings?.ordersWhatsappPhone, settings?.socialLinks?.whatsapp],
  )

  const open = useCallback(
    (text: string): void => {
      if (!phone) {
        showToast(t('common:whatsapp.notConfigured'), 'error')
        return
      }
      window.open(buildWhatsAppUrl(phone, text), '_blank', 'noopener,noreferrer')
    },
    [phone, showToast, t],
  )

  return { phone, isAvailable: phone !== null, open }
}
