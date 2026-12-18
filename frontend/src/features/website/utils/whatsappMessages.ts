import type { TFunction } from 'i18next'

export interface OrderMessageParams {
  /** Pharmacy name from the settings (the message greeting names it). */
  brand: string
  productName: string
  price: number
  originalPrice?: number
  category?: string
  productId?: string | number
  note?: string
}

export function buildOrderMessage(t: TFunction, p: OrderMessageParams): string {
  const currency = t('common:currency')
  const lines = [
    t('common:whatsapp.order.greeting', { brand: p.brand }),
    t('common:whatsapp.order.product', { name: p.productName }),
    p.category ? t('common:whatsapp.order.category', { category: p.category }) : '',
    p.originalPrice
      ? t('common:whatsapp.order.offerPrice', { price: p.price, originalPrice: p.originalPrice, currency })
      : t('common:whatsapp.order.price', { price: p.price, currency }),
    p.productId ? t('common:whatsapp.order.code', { id: p.productId }) : '',
    p.note ? t('common:whatsapp.order.note', { note: p.note }) : '',
  ].filter(Boolean)
  return `${lines.join('\n')}\n\n${t('common:whatsapp.order.confirm')}`
}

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
