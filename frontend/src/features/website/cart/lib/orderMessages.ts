import type { TFunction } from 'i18next'
import { addCents, formatCents, multiplyCents, parseCents } from '@/lib/money/cents'
import { formatMoney } from '@/lib/money/money'
import { normalizePhone } from '@/lib/egyptPhone'
import { fillTemplate } from '@/lib/messageTemplate'
import type { MessagingTemplates } from '@/app/context'
import type { CustomerDetails, PlacedOrder } from '../api/orders.types'
import type { CartLine } from '../state/cart.types'

/** The settings copy of an order message: the brand and the `messaging` templates (missing ones are left out). */
export interface OrderMessageCopy {
  brand: string
  messaging?: MessagingTemplates
}

/** `messaging.order_prescription_line` (no placeholders), or nothing when the template is missing. */
const prescriptionLine = (copy: OrderMessageCopy): string[] =>
  copy.messaging?.orderPrescriptionLine ? ['', fillTemplate(copy.messaging.orderPrescriptionLine, {})] : []

/**
 * Message for a RECORDED order: every figure comes from the server response, nothing from client state.
 * The pharmacy sees the order number and can match it to the dashboard. Without the `order_greeting`
 * template the message keeps its neutral structure: the number line, the lines and the totals.
 */
export function buildRegisteredOrderMessage(t: TFunction, order: PlacedOrder, locale: string, copy: OrderMessageCopy): string {
  const money = (amount: string): string => formatMoney(amount, order.currency_label_display, locale)
  const greeting = copy.messaging?.orderGreeting
  const numberLine = t('cart:message.orderNumber', { number: order.number })
  // The number is what the pharmacy matches against the dashboard: a greeting without `{number}` never drops it.
  const opening = greeting
    ? greeting.includes('{number}')
      ? [fillTemplate(greeting, { brand: copy.brand, number: order.number })]
      : [fillTemplate(greeting, { brand: copy.brand }), numberLine]
    : [numberLine]
  const parts: string[] = [
    ...opening,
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
  if (order.lines.some((line) => line.requires_prescription)) parts.push(...prescriptionLine(copy))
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
  copy: OrderMessageCopy,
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
  if (active.some((line) => line.requiresPrescription)) parts.push(...prescriptionLine(copy))
  return parts.join('\n')
}
