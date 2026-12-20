import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { buildWhatsAppUrl, extractWhatsAppPhone } from '../lib/whatsapp'
import { buildConsultationMessage, buildPrescriptionMessage } from '../features/website/utils/whatsappMessages'
import { useBranding } from './useBranding'
import { useToast } from './useToast'

export interface UseWhatsAppResult {
  phone: string | null
  isAvailable: boolean
  open: (text: string) => void
  /** Prescription message from the settings; null hides every "send a prescription" action. */
  prescriptionMessage: string | null
  /** Consultation message from the settings; null hides every "ask the pharmacist" action. */
  consultationMessage: string | null
}

/** Orders WhatsApp number (backend orders phone -> backend social WhatsApp) and the settings message templates. */
export function useWhatsApp(): UseWhatsAppResult {
  const { settings, brandName } = useBranding()
  const { showToast } = useToast()
  const { t } = useTranslation()

  const phone = useMemo(
    () => extractWhatsAppPhone(settings?.ordersWhatsappPhone) ?? extractWhatsAppPhone(settings?.socialLinks?.whatsapp),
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

  const messaging = settings?.messaging
  return {
    phone,
    isAvailable: phone !== null,
    open,
    prescriptionMessage: buildPrescriptionMessage(messaging, brandName),
    consultationMessage: buildConsultationMessage(messaging, brandName),
  }
}
