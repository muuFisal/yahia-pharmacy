import type { TFunction } from 'i18next'
import type { MessagingTemplates } from '@/app/context'
import { fillTemplate } from '@/lib/messageTemplate'
// Order messages live in `cart/lib/orderMessages.ts` (built from the server response, never from a single product card).

/** The prescription message from the `messaging` settings (`{brand}` only), or null: the action is then hidden. */
export function buildPrescriptionMessage(messaging: MessagingTemplates | undefined, brand: string): string | null {
  return messaging?.prescription ? fillTemplate(messaging.prescription, { brand }) : null
}

/** The consultation message from the `messaging` settings (`{brand}` only), or null: the action is then hidden. */
export function buildConsultationMessage(messaging: MessagingTemplates | undefined, brand: string): string | null {
  return messaging?.consultation ? fillTemplate(messaging.consultation, { brand }) : null
}

export interface ContactMessageParams {
  /** `messaging.contact_greeting` (`{brand}`, `{name}`); without it the message starts with the details. */
  greeting?: string
  brand: string
  name: string
  phone: string
  subject?: string
  message: string
}

export function buildContactMessage(t: TFunction, p: ContactMessageParams): string {
  const subject = p.subject?.trim()
  const name = p.name.trim()
  const lines = [
    p.greeting ? fillTemplate(p.greeting, { brand: p.brand, name }) : '',
    t('common:whatsapp.contact.name', { name }),
    t('common:whatsapp.contact.phone', { phone: p.phone.trim() }),
    subject ? t('common:whatsapp.contact.subject', { subject }) : '',
    t('common:whatsapp.contact.message', { message: p.message.trim() }),
  ].filter(Boolean)
  return lines.join('\n')
}
