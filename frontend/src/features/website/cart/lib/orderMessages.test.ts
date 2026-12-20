import { describe, expect, it } from 'vitest'
import i18n from '../../../../lib/i18n'
import type { CartLine } from '../state/cart.types'
import { placedOrder } from '../test/orderFixtures'
import { buildRegisteredOrderMessage, buildUnrecordedOrderMessage } from './orderMessages'

const cartLine = (id: number, name: string, over: Partial<CartLine> = {}): CartLine => ({
  productId: id, slug: `p-${id}`, name, imageUrl: null, requiresPrescription: false, quantity: 1, expectedUnitPrice: '80.00', ...over,
})

const customer = { name: 'Mona Ali', phone: '01012345678', address: '12 Nile St, Cairo', notes: '' }

const RX_LINE = 'Rx line from settings {brand}'
const copy = {
  brand: 'Acme Rx',
  messaging: { orderGreeting: 'Hi {brand}, order *{number}* {unknown}', orderPrescriptionLine: RX_LINE },
}
const noTemplates = { brand: 'Acme Rx' }

describe.each(['en', 'ar'])('order messages (%s)', (lng) => {
  const tFor = async () => {
    await i18n.changeLanguage(lng)
    return i18n.getFixedT(lng)
  }

  it('registered message greets with the settings template, substituting only its own placeholders', async () => {
    const t = await tFor()
    const text = buildRegisteredOrderMessage(t, placedOrder(), lng, copy)
    expect(text.split('\n')[0]).toBe('Hi Acme Rx, order *YP-000123* {unknown}')
  })

  it('a greeting without {number} is followed by the order-number line, so the number is never dropped', async () => {
    const t = await tFor()
    const text = buildRegisteredOrderMessage(t, placedOrder(), lng, { brand: 'Acme Rx', messaging: { orderGreeting: 'Hello {brand}' } })
    const [first, second] = text.split('\n')
    expect(first).toBe('Hello Acme Rx')
    expect(second).toBe(t('cart:message.orderNumber', { number: 'YP-000123' }))
  })

  it('without templates the registered message keeps the neutral structure: number, lines and totals only', async () => {
    const t = await tFor()
    const text = buildRegisteredOrderMessage(t, placedOrder(), lng, noTemplates)
    expect(text.split('\n')[0]).toBe(t('cart:message.orderNumber', { number: 'YP-000123' }))
    expect(text).not.toContain('Acme Rx')
    expect(text).not.toContain(RX_LINE)
    expect(text).toContain('Panadol')
    expect(text).toMatch(/139[.,٫]98|١٣٩[.,٫]٩٨/)
  })

  it('registered message carries the number, lines, totals, customer and the prescription notice', async () => {
    const t = await tFor()
    const text = buildRegisteredOrderMessage(t, placedOrder({ notes: 'Ring twice' }), lng, copy)
    expect(text).toContain('YP-000123')
    expect(text).toContain('Panadol')
    expect(text).toContain('Augmentin')
    expect(text).toContain('Mona Ali')
    expect(text).toContain('+201012345678')
    expect(text).toContain('12 Nile St, Cairo')
    expect(text).toContain('Ring twice')
    expect(text).toContain('EGP')
    expect(text).toContain(RX_LINE)
    // The figures are the server's, formatted for display.
    expect(text).toMatch(/139[.,٫]98|١٣٩[.,٫]٩٨/)
    // Unit prices are listed next to quantities (19.99 for Panadol, 80 for Augmentin).
    expect(text).toMatch(/19[.,٫]99|١٩[.,٫]٩٩/)
    expect(text).toMatch(/\(\s*(80|٨٠)\s/)
  })

  it('registered message omits the prescription notice when no line needs one', async () => {
    const t = await tFor()
    const order = placedOrder()
    order.lines = order.lines.map((l) => ({ ...l, requires_prescription: false }))
    expect(buildRegisteredOrderMessage(t, order, lng, copy)).not.toContain(RX_LINE)
  })

  it('unrecorded message starts with the warning, has no order number and skips unavailable lines', async () => {
    const t = await tFor()
    const text = buildUnrecordedOrderMessage(
      t,
      [cartLine(1, 'Panadol', { quantity: 2, expectedUnitPrice: '19.99' }), cartLine(2, 'Gone item', { status: 'unavailable' })],
      customer,
      'EGP',
      lng,
      copy,
    )
    expect(text.split('\n')[0]).toBe(lng === 'ar' ? '⚠️ طلب غير مسجّل في النظام' : '⚠️ Order NOT recorded in the system')
    expect(text).not.toMatch(/YP-/)
    expect(text).toContain('Panadol')
    expect(text).not.toContain('Gone item')
    expect(text).toContain('Mona Ali')
    expect(text).toMatch(/39[.,٫]98|٣٩[.,٫]٩٨/)
    expect(text).toMatch(/19[.,٫]99|١٩[.,٫]٩٩/)
    expect(text).toContain('01012345678')
  })

  it('unrecorded message normalizes the phone to ASCII digits', async () => {
    const t = await tFor()
    const text = buildUnrecordedOrderMessage(t, [cartLine(1, 'Panadol')], { ...customer, phone: '٠١٠١٢٣٤٥٦٧٨' }, 'EGP', lng, copy)
    expect(text).toContain('01012345678')
  })

  it('unrecorded message carries the prescription notice when an included line needs one', async () => {
    const t = await tFor()
    const text = buildUnrecordedOrderMessage(t, [cartLine(1, 'Rx drug', { requiresPrescription: true })], customer, 'EGP', lng, copy)
    expect(text).toContain(RX_LINE)
    expect(buildUnrecordedOrderMessage(t, [cartLine(1, 'Rx drug', { requiresPrescription: true })], customer, 'EGP', lng, noTemplates)).not.toContain(RX_LINE)
  })
})
