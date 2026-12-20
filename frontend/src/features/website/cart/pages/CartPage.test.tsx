import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { product } from '../../catalog/test/fixtures'
import { catalogApi } from '../../catalog/api/catalog.api'
import { OrderRejectedError, ordersApi } from '../api/orders.api'
import type { OrderRejection, PlacedOrder } from '../api/orders.types'
import { assignLocation } from '../lib/browserNavigation'
import { LAST_ORDER_KEY } from '../lib/lastOrder'
import { CART_STORAGE_KEY, loadCart } from '../state/cartStorage'
import type { CartLine } from '../state/cart.types'
import { placedOrder } from '../test/orderFixtures'
import { buildRegisteredOrderMessage } from '../lib/orderMessages'
import { CartPage } from './CartPage'
import { OrderSuccessPage } from './OrderSuccessPage'
import { settingsKey } from '../../../../app/providers/settingsCache'
import i18n from '../../../../lib/i18n'

vi.mock('../../catalog/api/catalog.api', () => ({ catalogApi: { getProduct: vi.fn() } }))
vi.mock('../lib/browserNavigation', () => ({ assignLocation: vi.fn() }))
vi.mock('../lib/orderMessages', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/orderMessages')>()
  return { ...actual, buildRegisteredOrderMessage: vi.fn(actual.buildRegisteredOrderMessage) }
})
vi.mock('../api/orders.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/orders.api')>()
  return { ...actual, ordersApi: { place: vi.fn() } }
})

const place = vi.mocked(ordersApi.place)
const getProduct = vi.mocked(catalogApi.getProduct)

const settingsWith = (platform: Record<string, unknown> = {}) =>
  mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_enabled: true, orders_whatsapp_phone: '01099999999', ...platform } })

const line = (id: number, name: string, over: Partial<CartLine> = {}): CartLine => ({
  productId: id, slug: `p-${id}`, name, imageUrl: null, requiresPrescription: false, quantity: 1, expectedUnitPrice: '80.00', ...over,
})

const seed = (lines: CartLine[]): void => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines }))
}

const popup = () => ({ closed: false, close: vi.fn(), location: { href: '' } })
let win: ReturnType<typeof popup>

const renderCart = (opts: { lines?: CartLine[]; settings?: ReturnType<typeof settingsWith> | null } = {}) => {
  seed(opts.lines ?? [line(1, 'Panadol', { quantity: 2, expectedUnitPrice: '19.99' }), line(2, 'Augmentin', { requiresPrescription: true })])
  return renderWithProviders(
    <Routes>
      <Route path="/cart" element={<CartPage />} />
      <Route path="/cart/success" element={<OrderSuccessPage />} />
      <Route path="/products" element={<p>products page</p>} />
    </Routes>,
    { route: '/cart', language: 'en', settings: opts.settings === undefined ? settingsWith() : opts.settings },
  )
}

const reject = (rejection: OrderRejection) => place.mockRejectedValueOnce(new OrderRejectedError(rejection))

async function fillForm(user: ReturnType<typeof userEvent.setup>, over: Partial<Record<'name' | 'phone' | 'address' | 'notes', string>> = {}) {
  const values = { name: 'Mona Ali', phone: '01012345678', address: '12 Nile St, Cairo', notes: '', ...over }
  await user.type(screen.getByLabelText('Full name'), values.name)
  await user.type(screen.getByLabelText('Mobile number'), values.phone)
  await user.type(screen.getByLabelText('Delivery address'), values.address)
  if (values.notes) await user.type(screen.getByLabelText('Notes (optional)'), values.notes)
}

const submitButton = () => screen.getByRole('button', { name: 'Place order' })
const ready = () => waitFor(() => expect(submitButton()).toBeEnabled())

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  win = popup()
  place.mockReset()
  vi.mocked(assignLocation).mockReset()
  getProduct.mockReset()
  getProduct.mockImplementation(async (slug) => {
    const id = Number(slug.replace('p-', ''))
    return product({ id, slug, price: id === 1 ? '19.99' : '80.00' })
  })
  vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CartPage', () => {
  it('shows the empty state with a way back to the catalog', () => {
    renderCart({ lines: [] })
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products')
  })

  it('places the order with one request, an Idempotency-Key, ASCII phone digits, then clears the cart and goes to success', async () => {
    const user = userEvent.setup()
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user, { phone: '٠١٠١٢٣٤٥٦٧٨' })
    await user.click(submitButton())

    expect(await screen.findByText('YP-000123')).toBeInTheDocument()
    expect(place).toHaveBeenCalledTimes(1)
    const [body, key] = place.mock.calls[0]
    expect(body).toEqual({
      name: 'Mona Ali',
      phone: '01012345678',
      address: '12 Nile St, Cairo',
      items: [
        { product_id: 1, quantity: 2, expected_unit_price: '19.99' },
        { product_id: 2, quantity: 1, expected_unit_price: '80.00' },
      ],
    })
    expect(key).toMatch(/^[\x21-\x7E]{8,100}$/)
    expect(loadCart()).toEqual([])
    expect(JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) ?? '{}').order.number).toBe('YP-000123')
  })

  it('test_whatsapp_is_opened_with_a_pre_opened_window_or_same_tab: the window is opened synchronously in the click, then pointed at the registered message', async () => {
    const user = userEvent.setup()
    let resolve!: (order: PlacedOrder) => void
    place.mockReturnValueOnce(new Promise<PlacedOrder>((r) => { resolve = r }))
    renderCart()
    await ready()
    await fillForm(user)
    fireEvent.click(submitButton())

    // Still awaiting the server: the popup must already exist (iOS Safari blocks window.open after an await).
    expect(window.open).toHaveBeenCalledTimes(1)
    expect(place).toHaveBeenCalledTimes(1)
    expect(win.location.href).toBe('')

    resolve(placedOrder())
    await screen.findByText('YP-000123')
    const url = new URL(win.location.href)
    expect(url.origin + url.pathname).toBe('https://wa.me/201099999999')
    const text = url.searchParams.get('text') ?? ''
    expect(text).toContain('YP-000123')
    expect(text).toContain('Panadol')
    expect(assignLocation).not.toHaveBeenCalled()
  })

  it('falls back to the same tab when the popup is blocked, after the success state was saved', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'open').mockReturnValue(null)
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    await waitFor(() => expect(assignLocation).toHaveBeenCalledTimes(1))
    expect(vi.mocked(assignLocation).mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/201099999999\?text=/)
    expect(sessionStorage.getItem(LAST_ORDER_KEY)).not.toBeNull()
    expect(loadCart()).toEqual([])
  })

  it('an exception after the order exists never shows the unrecorded fallback', async () => {
    const user = userEvent.setup()
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user)
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === CART_STORAGE_KEY) throw new Error('quota')
      return setItem.call(this, key, value)
    })
    await user.click(submitButton())

    expect(await screen.findByText('YP-000123')).toBeInTheDocument()
    expect(screen.queryByText('We could not confirm your order')).toBeNull()
  })

  it('still shows the order when sessionStorage cannot be written (router state carries it)', async () => {
    const user = userEvent.setup()
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user)
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === LAST_ORDER_KEY) throw new Error('private mode')
      return setItem.call(this, key, value)
    })
    await user.click(submitButton())

    expect(await screen.findByText('YP-000123')).toBeInTheDocument()
    expect(screen.queryByText('cart page')).toBeNull()
  })

  it('does not call the server nor open a window while the form is invalid, and shows field errors', async () => {
    const user = userEvent.setup()
    renderCart()
    await ready()
    await user.type(screen.getByLabelText('Mobile number'), '12345')
    await user.click(submitButton())

    expect(place).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText(/valid Egyptian mobile number/)).toBeInTheDocument()
    expect(screen.getByText('Please enter the delivery address.')).toBeInTheDocument()
  })

  it('maps server validation errors onto the fields and keeps the cart', async () => {
    const user = userEvent.setup()
    reject({ kind: 'validation', message: 'Invalid data', fields: { phone: ['Phone rejected by server'] } })
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('Phone rejected by server')).toBeInTheDocument()
    expect(win.close).toHaveBeenCalled()
    expect(loadCart()).toHaveLength(2)
  })

  it('PRICE_CHANGED marks the lines, closes the popup and "Update prices" adopts the new expectation for the next try', async () => {
    const user = userEvent.setup()
    reject({ kind: 'price-changed', message: 'Prices changed', lines: [{ productId: 2, expectedUnitPrice: '80.00', unitPrice: '90.00' }] })
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('Price changed: was 80 EGP, now 90 EGP')).toBeInTheDocument()
    expect(win.close).toHaveBeenCalled()
    expect(submitButton()).toBeDisabled()
    expect(loadCart().find((l) => l.productId === 2)?.expectedUnitPrice).toBe('80.00')

    await user.click(screen.getAllByRole('button', { name: 'Update prices' })[0])
    expect(loadCart().find((l) => l.productId === 2)?.expectedUnitPrice).toBe('90.00')

    place.mockResolvedValueOnce(placedOrder())
    await user.click(submitButton())
    await screen.findByText('YP-000123')
    expect(place.mock.calls[1][0].items[1].expected_unit_price).toBe('90.00')
  })

  it('PRODUCTS_UNAVAILABLE marks the lines and "Remove unavailable items" drops them', async () => {
    const user = userEvent.setup()
    reject({ kind: 'unavailable', message: 'Unavailable', lines: [{ productId: 2, reason: 'out_of_stock' }] })
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('Out of stock')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    await user.click(screen.getAllByRole('button', { name: 'Remove unavailable items' })[0])
    expect(loadCart().map((l) => l.productId)).toEqual([1])
    await waitFor(() => expect(submitButton()).toBeEnabled())
  })

  it('closes the pre-opened window and still shows success when building the WhatsApp URL throws', async () => {
    const user = userEvent.setup()
    vi.mocked(buildRegisteredOrderMessage).mockImplementationOnce(() => {
      throw new Error('template exploded')
    })
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('YP-000123')).toBeInTheDocument()
    expect(win.close).toHaveBeenCalled()
    expect(win.location.href).toBe('')
    expect(assignLocation).not.toHaveBeenCalled()
    expect(JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) ?? '{}').waUrl).toBeNull()
  })

  it('handles the backend two-round-trip contract: unavailable first, then a price change, then success', async () => {
    const user = userEvent.setup()
    reject({ kind: 'unavailable', message: 'Unavailable', lines: [{ productId: 2, reason: 'out_of_stock' }] })
    reject({ kind: 'price-changed', message: 'Prices changed', lines: [{ productId: 1, expectedUnitPrice: '19.99', unitPrice: '21.00' }] })
    place.mockResolvedValueOnce(placedOrder())
    renderCart()
    await ready()
    await fillForm(user)

    await user.click(submitButton())
    expect(await screen.findByText('Out of stock')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Remove unavailable items' })[0])
    await waitFor(() => expect(submitButton()).toBeEnabled())

    await user.click(submitButton())
    expect(await screen.findByText('Price changed: was 19.99 EGP, now 21 EGP')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    await user.click(screen.getAllByRole('button', { name: 'Update prices' })[0])

    await user.click(submitButton())
    await screen.findByText('YP-000123')
    expect(place).toHaveBeenCalledTimes(3)
    expect(place.mock.calls[2][0].items).toEqual([{ product_id: 1, quantity: 2, expected_unit_price: '21.00' }])
  })

  it('shows the server message for ORDERS_DISABLED and blocks further submits', async () => {
    const user = userEvent.setup()
    reject({ kind: 'orders-disabled', message: 'We are closed for today' })
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('We are closed for today')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    expect(loadCart()).toHaveLength(2)
  })

  it('disables submit and shows the configured message when ordering is switched off', async () => {
    renderCart({ settings: settingsWith({ orders_enabled: false, orders_disabled_message_display: 'Back on Saturday' }) })
    expect(screen.getByText('Back on Saturday')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
  })

  it('says ordering is unavailable right now (not switched off) and blocks submit when the settings never loaded', async () => {
    const user = userEvent.setup()
    renderCart({ settings: null })
    expect(screen.getByText(i18n.t('cart:ordersUnavailable'))).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('cart:ordersDisabled'))).toBeNull()
    expect(submitButton()).toBeDisabled()
    await fillForm(user)
    await user.click(submitButton())
    expect(place).not.toHaveBeenCalled()
  })

  it('keeps the switched-off wording when the shop turned ordering off', async () => {
    renderCart({ settings: settingsWith({ orders_enabled: false }) })
    expect(screen.getByText(i18n.t('cart:ordersDisabled'))).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('cart:ordersUnavailable'))).toBeNull()
  })

  it('fails closed when orders_enabled was never set: checkout is off, like the backend, with neutral wording', async () => {
    const user = userEvent.setup()
    renderCart({ settings: mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_whatsapp_phone: '01099999999' } }) })
    expect(screen.getByText(i18n.t('cart:ordersUnavailable'))).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('cart:ordersDisabled'))).toBeNull()
    expect(submitButton()).toBeDisabled()
    await fillForm(user)
    await user.click(submitButton())
    expect(place).not.toHaveBeenCalled()
  })

  it('treats a missing WhatsApp number like ordering switched off: no request, no window', async () => {
    const user = userEvent.setup()
    renderCart({ settings: settingsWith({ orders_whatsapp_phone: null }) })
    expect(screen.getByText('Online ordering is temporarily unavailable, please call us.')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    await fillForm(user)
    await user.click(submitButton())
    expect(place).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('refuses to submit below the minimum order and explains it without calling the server', async () => {
    const user = userEvent.setup()
    renderCart({ lines: [line(2, 'Augmentin')], settings: settingsWith({ min_order_amount: '200.00' }) })
    await ready()
    await fillForm(user)
    await user.click(submitButton())

    expect(await screen.findByText('The minimum order is 200 EGP. Your estimated subtotal is 80 EGP.')).toBeInTheDocument()
    expect(place).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('shows the server BELOW_MINIMUM message', async () => {
    const user = userEvent.setup()
    reject({ kind: 'below-minimum', message: 'Order is below the minimum', minimum: '200.00', subtotal: '80.00' })
    renderCart()
    await ready()
    await fillForm(user)
    await user.click(submitButton())
    expect(await screen.findByText('Order is below the minimum')).toBeInTheDocument()
  })

  describe('test_non_422_failure_offers_unrecorded_whatsapp_and_keeps_the_cart', () => {
    // The api layer maps network errors, 5xx, 429 and timeouts to `unrecorded-eligible` (orders.api.test covers each
    // mapping); the page must treat that, a 409 conflict and any unexpected throw the same way.
    it.each([
      ['an api-mapped failure (network / 5xx / 429 / timeout)', () => new OrderRejectedError({ kind: 'unrecorded-eligible' })],
      ['an idempotency conflict', () => new OrderRejectedError({ kind: 'unrecorded-eligible', conflict: true })],
      ['an unexpected exception', () => new Error('boom')],
    ])('after %s the cart is kept and the unrecorded notice appears', async (_name, failure) => {
      const user = userEvent.setup()
      place.mockRejectedValueOnce(failure())
      renderCart()
      await ready()
      await fillForm(user)
      await user.click(submitButton())

      expect(await screen.findByText('We could not confirm your order')).toBeInTheDocument()
      expect(loadCart()).toHaveLength(2)
      expect(win.close).toHaveBeenCalled()
      expect(sessionStorage.getItem(LAST_ORDER_KEY)).toBeNull()
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    })

    it('"Send on WhatsApp anyway" opens the unrecorded message (warning first, no number) from its own click', async () => {
      const user = userEvent.setup()
      reject({ kind: 'unrecorded-eligible' })
      renderCart()
      await ready()
      await fillForm(user, { notes: 'Ring twice' })
      await user.click(submitButton())
      await screen.findByText('We could not confirm your order')

      const second = popup()
      vi.mocked(window.open).mockReturnValue(second as unknown as Window)
      await user.click(screen.getByRole('button', { name: 'Send on WhatsApp anyway' }))

      const url = new URL(second.location.href)
      expect(url.origin + url.pathname).toBe('https://wa.me/201099999999')
      const text = url.searchParams.get('text') ?? ''
      expect(text.split('\n')[0]).toMatch(/NOT recorded/)
      expect(text).not.toMatch(/YP-/)
      expect(text).toContain('Panadol')
      expect(text).toContain('Ring twice')
      expect(place).toHaveBeenCalledTimes(1)
      expect(loadCart()).toHaveLength(2)
    })

    it('uses the cached WhatsApp number when the live settings carry none', async () => {
      // Ordering fails closed, so "settings never loaded" can no longer reach checkout; the cached number is
      // still the fallback when the live payload has ordering on but lost its number.
      const user = userEvent.setup()
      localStorage.setItem(settingsKey('en'), JSON.stringify({ ordersWhatsappPhone: '01055555555' }))
      reject({ kind: 'unrecorded-eligible' })
      renderCart({ settings: settingsWith({ orders_whatsapp_phone: null }) })
      await ready()
      await fillForm(user)
      await user.click(submitButton())
      await screen.findByText('We could not confirm your order')

      const second = popup()
      vi.mocked(window.open).mockReturnValue(second as unknown as Window)
      await user.click(screen.getByRole('button', { name: 'Send on WhatsApp anyway' }))
      expect(second.location.href).toMatch(/^https:\/\/wa\.me\/201055555555\?text=/)
    })

    it('a 409 conflict keeps the unrecorded options but rotates the key for the next try', async () => {
      const user = userEvent.setup()
      reject({ kind: 'unrecorded-eligible', conflict: true })
      place.mockResolvedValueOnce(placedOrder())
      renderCart()
      await ready()
      await fillForm(user)
      await user.click(submitButton())
      expect(await screen.findByText('We could not confirm your order')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Send on WhatsApp anyway' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Try again' }))
      await screen.findByText('YP-000123')
      expect(place.mock.calls[1][1]).not.toBe(place.mock.calls[0][1])
    })

    it('"Try again" reuses the Idempotency-Key while the cart and the form are unchanged, and uses a new one after an edit', async () => {
      const user = userEvent.setup()
      reject({ kind: 'unrecorded-eligible' })
      reject({ kind: 'unrecorded-eligible' })
      place.mockResolvedValueOnce(placedOrder())
      renderCart()
      await ready()
      await fillForm(user)
      await user.click(submitButton())
      await screen.findByText('We could not confirm your order')

      await user.click(screen.getByRole('button', { name: 'Try again' }))
      await waitFor(() => expect(place).toHaveBeenCalledTimes(2))
      expect(place.mock.calls[1][1]).toBe(place.mock.calls[0][1])

      await screen.findByText('We could not confirm your order')
      await user.type(screen.getByLabelText('Notes (optional)'), 'Leave at the door')
      await user.click(screen.getByRole('button', { name: 'Try again' }))
      await screen.findByText('YP-000123')
      expect(place.mock.calls[2][1]).not.toBe(place.mock.calls[0][1])
    })
  })
})
