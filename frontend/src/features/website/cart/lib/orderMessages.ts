import type { TFunction } from 'i18next'
import { addCents, formatCents, multiplyCents, parseCents } from '@/lib/money/cents'
import { formatMoney } from '@/lib/money/money'
import { normalizePhone } from '@/lib/egyptPhone'
import type { CustomerDetails, PlacedOrder } from '../api/orders.types'
import type { CartLine } from '../state/cart.types'

/**
 * Message for a RECORDED order: every figure comes from the server response, nothing from client state.
 * The pharmacy sees the order number and can match it to the dashboard.
 */
export function buildRegisteredOrderMessage(t: TFunction, order: PlacedOrder, locale: string): string {
  const money = (amount: string): string => formatMoney(amount, order.currency_label_display, locale)
  const parts: string[] = [
    t('cart:message.greeting', { number: order.number }),
    t('cart:message.customerName', { name: order.customer.name }),
    t('cart:message.customerPhone', { phone: order.customer.phone }),
    t('cart:message.customerAddress', { address: order.customer.address }),
  ]
  if (order.notes) parts.push(t('cart:message.notes', { notes: order.notes }))
  parts.push('', t('cart:message.itemsHeading'))
  for (const line of order.lines) {
    parts.push(t('cart:message.item', { name: line.name_display, quantity: line.quantity, unitPrice: money(line.unit_price), total: money(line.line_total) }))
  }
  parts.push(
    '',
    t('cart:message.subtotal', { amount: money(order.subtotal) }),
    t('cart:message.delivery', { amount: money(order.delivery_fee) }),
    t('cart:message.total', { amount: money(order.total) }),
  )
  if (order.lines.some((line) => line.requires_prescription)) parts.push('', t('cart:message.prescription'))
  return parts.join('\n')
}

/**
 * Message for an order that could NOT be recorded: it starts with the warning, carries no number and its figures
 * are estimates from the visitor's cart (the pharmacy must confirm them by hand).
 */
export function buildUnrecordedOrderMessage(
  t: TFunction,
  lines: CartLine[],
  customer: CustomerDetails,
  currency: string,
  locale: string,
): string {
  const money = (amount: string): string => formatMoney(amount, currency, locale)
  const active = lines.filter((line) => line.status !== 'unavailable')
  const parts: string[] = [
    t('cart:message.unrecordedWarning'),
    t('cart:message.unrecordedDetail'),
    '',
    t('cart:message.customerName', { name: customer.name }),
    t('cart:message.customerPhone', { phone: normalizePhone(customer.phone) }),
    t('cart:message.customerAddress', { address: customer.address }),
  ]
  if (customer.notes.trim()) parts.push(t('cart:message.notes', { notes: customer.notes.trim() }))
  parts.push('', t('cart:message.itemsHeading'))

  let cents = 0
  for (const line of active) {
    const lineCents = multiplyCents(parseCents(line.expectedUnitPrice) ?? 0, line.quantity)
    cents = addCents(cents, lineCents)
    parts.push(t('cart:message.item', { name: line.name, quantity: line.quantity, unitPrice: money(line.expectedUnitPrice), total: money(formatCents(lineCents)) }))
  }
  parts.push('', t('cart:message.estimatedTotal', { amount: money(formatCents(cents)) }))
  if (active.some((line) => line.requiresPrescription)) parts.push('', t('cart:message.prescription'))
  return parts.join('\n')
}
