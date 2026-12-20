import type { TFunction } from 'i18next'
// Order messages live in `cart/lib/orderMessages.ts` (built from the server response, never from a single product card).

export function buildPrescriptionMessage(t: TFunction): string {
  return t('common:whatsapp.prescription')
}

export function buildConsultationMessage(t: TFunction): string {
  return t('common:whatsapp.consultation')
}

export interface ContactMessageParams {
  brand: string
  name: string
  phone: string
  subject?: string
  message: string
}

export function buildContactMessage(t: TFunction, p: ContactMessageParams): string {
  const subject = p.subject?.trim()
  const lines = [
    t('common:whatsapp.contact.greeting', { brand: p.brand }),
    t('common:whatsapp.contact.name', { name: p.name.trim() }),
    t('common:whatsapp.contact.phone', { phone: p.phone.trim() }),
    subject ? t('common:whatsapp.contact.subject', { subject }) : '',
    t('common:whatsapp.contact.message', { message: p.message.trim() }),
  ].filter(Boolean)
  return lines.join('\n')
}
