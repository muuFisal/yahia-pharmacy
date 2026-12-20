import type { TFunction } from 'i18next'
import type { StorefrontProductCard } from '../catalog/api/catalog.types'
import { formatAmount } from '../catalog/lib/money'

export interface OrderMessageParams {
  /** Pharmacy name from the settings (the message greeting names it). */
  brand: string
  product: StorefrontProductCard
  /** Currency label from the platform settings. */
  currency: string
  locale: string
  note?: string
}

/** Prices in the message are the API's, formatted for display; the server re-reads them when the order is placed. */
export function buildOrderMessage(t: TFunction, p: OrderMessageParams): string {
  const { product } = p
  const lines = [
    t('common:whatsapp.order.greeting', { brand: p.brand }),
    t('common:whatsapp.order.product', { name: product.name_display }),
    t('common:whatsapp.order.category', { category: product.category.name_display }),
    product.compare_at_price
      ? t('common:whatsapp.order.offerPrice', {
          price: formatAmount(product.price, p.locale),
          originalPrice: formatAmount(product.compare_at_price, p.locale),
          currency: p.currency,
        })
      : t('common:whatsapp.order.price', { price: formatAmount(product.price, p.locale), currency: p.currency }),
    t('common:whatsapp.order.code', { id: product.sku }),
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
