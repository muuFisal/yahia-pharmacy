import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { product } from '../../catalog/test/fixtures'
import { catalogApi } from '../../catalog/api/catalog.api'
import { CART_STORAGE_KEY } from '../state/cartStorage'
import type { CartLine } from '../state/cart.types'
import { CartDrawer } from './CartDrawer'

vi.mock('../../catalog/api/catalog.api', () => ({ catalogApi: { getProduct: vi.fn() } }))

const settings = mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_enabled: true, orders_whatsapp_phone: '01099999999' } })

const line = (id: number, name: string, over: Partial<CartLine> = {}): CartLine => ({
  productId: id, slug: `p-${id}`, name, imageUrl: null, requiresPrescription: false, quantity: 1, expectedUnitPrice: '80.00', ...over,
})

const seed = (lines: CartLine[]): void => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, lines }))
}

const Harness: React.FC = () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>trigger</button>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  )
}

const getProduct = vi.mocked(catalogApi.getProduct)

beforeEach(() => {
  getProduct.mockReset()
  getProduct.mockImplementation(async (slug) => {
    const id = Number(slug.replace('p-', ''))
    return product({ id, slug, name_display: `Item ${id}`, price: '80.00' })
  })
})

const renderOpen = (lines: CartLine[]) => {
  seed(lines)
  return renderWithProviders(<CartDrawer open onClose={vi.fn()} />, { language: 'en', settings })
}

describe('CartDrawer', () => {
  it('is an accessible modal dialog labelled by its title', () => {
    renderOpen([line(1, 'Panadol')])
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleName('Your cart')
    expect(dialog.className).toContain('end-0')
  })

  it('renders nothing while closed', () => {
    seed([line(1, 'Panadol')])
    renderWithProviders(<CartDrawer open={false} onClose={vi.fn()} />, { language: 'en', settings })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('lists the lines with the exact estimated subtotal and a checkout link', () => {
    renderOpen([line(1, 'Panadol', { quantity: 2, expectedUnitPrice: '19.99' }), line(2, 'Vitamin C', { expectedUnitPrice: '0.10' })])
    expect(screen.getByText('Panadol')).toBeInTheDocument()
    expect(screen.getByText('Vitamin C')).toBeInTheDocument()
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('40.08 EGP')
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/cart')
  })

  it('changes the quantity with the stepper and clamps at the bounds', async () => {
    const user = userEvent.setup()
    renderOpen([line(1, 'Panadol')])
    await user.click(screen.getByRole('button', { name: 'Increase quantity of Panadol' }))
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Panadol' })).toHaveValue(2)
    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Panadol' }))
    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Panadol' }))
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Panadol' })).toHaveValue(1)
    expect(screen.getByRole('button', { name: 'Decrease quantity of Panadol' })).toBeDisabled()
  })

  it('removes a line and shows the empty state', async () => {
    const user = userEvent.setup()
    renderOpen([line(1, 'Panadol')])
    await user.click(screen.getByRole('button', { name: 'Remove Panadol' }))
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Checkout' })).toBeNull()
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull()
  })

  it('shows the prescription notice only when a line needs a prescription', () => {
    const { unmount } = renderOpen([line(1, 'Panadol')])
    expect(screen.queryByTestId('cart-rx-notice')).toBeNull()
    unmount()
    renderOpen([line(1, 'Panadol'), line(2, 'Antibiotic', { requiresPrescription: true })])
    expect(screen.getByTestId('cart-rx-notice')).toBeInTheDocument()
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    seed([line(1, 'Panadol')])
    renderWithProviders(<Harness />, { language: 'en', settings })
    const trigger = screen.getByRole('button', { name: 'trigger' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog')
    expect(dialog.contains(document.activeElement)).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it('closes from the backdrop and the close button', async () => {
    const user = userEvent.setup()
    seed([line(1, 'Panadol')])
    renderWithProviders(<Harness />, { language: 'en', settings })
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    await user.click(screen.getByRole('button', { name: 'Close cart' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    fireEvent.click(screen.getByTestId('cart-backdrop'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('traps Tab inside the dialog', async () => {
    const user = userEvent.setup()
    renderOpen([line(1, 'Panadol')])
    const dialog = screen.getByRole('dialog')
    for (let i = 0; i < 12; i++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
    for (let i = 0; i < 12; i++) {
      await user.tab({ shift: true })
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
  })

  it('locks body scroll while open and restores it on close', () => {
    const { unmount } = renderOpen([line(1, 'Panadol')])
    expect(document.body.style.overflow).toBe('hidden')
    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('refreshes prices on open and offers "Update prices" for changed lines', async () => {
    const user = userEvent.setup()
    getProduct.mockImplementation(async (slug) => product({ id: 1, slug, price: '95.00' }))
    renderOpen([line(1, 'Panadol')])
    expect(await screen.findByText(/Price changed: was 80 EGP, now 95 EGP/)).toBeInTheDocument()
    expect(localStorage.getItem(CART_STORAGE_KEY)).toContain('80.00')
    await user.click(screen.getByRole('button', { name: 'Update prices' }))
    await waitFor(() => expect(screen.queryByText(/Price changed/)).toBeNull())
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('95 EGP')
    expect(localStorage.getItem(CART_STORAGE_KEY)).toContain('95.00')
  })

  it('marks out-of-stock lines unavailable, excludes them from the subtotal and can remove them', async () => {
    const user = userEvent.setup()
    getProduct.mockImplementation(async (slug) => product({ id: Number(slug.replace('p-', '')), slug, in_stock: slug !== 'p-2' }))
    renderOpen([line(1, 'Panadol'), line(2, 'Gone')])
    const row = (await screen.findByText('Out of stock')).closest('li') as HTMLElement
    expect(within(row).getByText('Gone')).toBeInTheDocument()
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent('80 EGP')
    await user.click(screen.getByRole('button', { name: 'Remove unavailable items' }))
    expect(screen.queryByText('Gone')).toBeNull()
  })

  it('shows a 404 product as no longer available', async () => {
    const { ApiError } = await import('@/lib/api/errors')
    getProduct.mockRejectedValue(new ApiError('nope', 404, 'RESOURCE_NOT_FOUND'))
    renderOpen([line(1, 'Panadol')])
    expect(await screen.findByText('No longer available')).toBeInTheDocument()
  })

  it('keeps Escape and the Tab trap working after Remove drops focus', async () => {
    const user = userEvent.setup()
    seed([line(1, 'Panadol'), line(2, 'Other')])
    renderWithProviders(<Harness />, { language: 'en', settings })
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    await user.click(screen.getByRole('button', { name: 'Remove Panadol' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.contains(document.activeElement)).toBe(true)
    for (let i = 0; i < 8; i++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
    await user.click(screen.getByRole('button', { name: 'Remove Other' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps focus in the panel when the focused stepper button becomes disabled', async () => {
    const user = userEvent.setup()
    renderOpen([line(1, 'Panadol', { quantity: 98 })])
    await user.click(screen.getByRole('button', { name: 'Increase quantity of Panadol' }))
    expect(screen.getByRole('button', { name: 'Increase quantity of Panadol' })).toBeDisabled()
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
    await user.tab()
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  })

  it('falls back to the opener ref when focus was on body', () => {
    seed([line(1, 'Panadol')])
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    const ref = { current: opener }
    ;(document.activeElement as HTMLElement | null)?.blur()
    const { unmount } = renderWithProviders(<CartDrawer open onClose={vi.fn()} returnFocusRef={ref} />, { language: 'en', settings })
    unmount()
    expect(opener).toHaveFocus()
    opener.remove()
  })

  it('renders a disabled, unfocusable checkout when every line is unavailable', async () => {
    const { ApiError } = await import('@/lib/api/errors')
    getProduct.mockRejectedValue(new ApiError('nope', 404, 'RESOURCE_NOT_FOUND'))
    renderOpen([line(1, 'Panadol')])
    await screen.findByText('No longer available')
    expect(screen.queryByRole('link', { name: 'Checkout' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
  })

  it('disables checkout and explains when orders are turned off', () => {
    seed([line(1, 'Panadol')])
    renderWithProviders(<CartDrawer open onClose={vi.fn()} />, {
      language: 'en',
      settings: mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_enabled: false } }),
    })
    expect(screen.queryByRole('link', { name: 'Checkout' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
    expect(screen.getByTestId('cart-orders-disabled')).toBeInTheDocument()
    expect(screen.queryByTestId('cart-orders-unavailable')).toBeNull()
  })

  it('disables checkout with the neutral "unavailable right now" note when the settings never loaded', () => {
    seed([line(1, 'Panadol')])
    renderWithProviders(<CartDrawer open onClose={vi.fn()} />, { language: 'en', settings: null })
    expect(screen.queryByRole('link', { name: 'Checkout' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
    expect(screen.getByTestId('cart-orders-unavailable')).toHaveTextContent(/unavailable right now/i)
    expect(screen.queryByTestId('cart-orders-disabled')).toBeNull()
    expect(screen.queryByTestId('cart-no-orders-phone')).toBeNull()
  })

  it('disables checkout when there is no WhatsApp number to send the order to', () => {
    seed([line(1, 'Panadol')])
    renderWithProviders(<CartDrawer open onClose={vi.fn()} />, {
      language: 'en',
      settings: mapStorefrontSettings({ platform: { currency_label_display: 'EGP', orders_enabled: true, orders_whatsapp_phone: null } }),
    })
    expect(screen.queryByRole('link', { name: 'Checkout' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
    expect(screen.getByTestId('cart-no-orders-phone')).toBeInTheDocument()
  })

  it('shows 99 immediately when a larger number is typed', async () => {
    const user = userEvent.setup()
    renderOpen([line(1, 'Panadol')])
    const input = screen.getByRole('spinbutton', { name: 'Quantity of Panadol' })
    await user.clear(input)
    await user.type(input, '150')
    expect(input).toHaveValue(99)
  })
})
