import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { assignLocation } from '../lib/browserNavigation'
import { LAST_ORDER_KEY, saveLastOrder } from '../lib/lastOrder'
import { placedOrder } from '../test/orderFixtures'
import { OrderSuccessPage } from './OrderSuccessPage'

vi.mock('../lib/browserNavigation', () => ({ assignLocation: vi.fn() }))

const renderSuccess = () =>
  renderWithProviders(
    <Routes>
      <Route path="/cart/success" element={<OrderSuccessPage />} />
      <Route path="/cart" element={<p>cart page</p>} />
      <Route path="/products" element={<p>products page</p>} />
    </Routes>,
    { route: '/cart/success', language: 'en' },
  )

beforeEach(() => {
  sessionStorage.clear()
  vi.mocked(assignLocation).mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('OrderSuccessPage', () => {
  it('renders the stored order: number, customer, lines and server totals', () => {
    saveLastOrder({ order: placedOrder(), waUrl: 'https://wa.me/201099999999?text=hi' })
    renderSuccess()
    expect(screen.getByText('YP-000123')).toBeInTheDocument()
    expect(screen.getByText('Mona Ali')).toBeInTheDocument()
    expect(screen.getByText('Panadol')).toBeInTheDocument()
    expect(screen.getByText('Augmentin')).toBeInTheDocument()
    expect(screen.getByText('139.98 EGP')).toBeInTheDocument()
    expect(screen.getByText('20 EGP')).toBeInTheDocument()
    expect(screen.getByText(/need a prescription/)).toBeInTheDocument()
  })

  it('redirects to the cart when there is no stored order', () => {
    renderSuccess()
    expect(screen.getByText('cart page')).toBeInTheDocument()
  })

  it('redirects to the cart when the stored value is corrupt', () => {
    sessionStorage.setItem(LAST_ORDER_KEY, '{not json')
    renderSuccess()
    expect(screen.getByText('cart page')).toBeInTheDocument()
  })

  it('"Open WhatsApp again" opens the saved link from its own click', async () => {
    const user = userEvent.setup()
    const win = { closed: false, close: vi.fn(), location: { href: '' } }
    vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window)
    saveLastOrder({ order: placedOrder(), waUrl: 'https://wa.me/201099999999?text=hi' })
    renderSuccess()
    await user.click(screen.getByRole('button', { name: 'Open WhatsApp again' }))
    expect(win.location.href).toBe('https://wa.me/201099999999?text=hi')
  })

  it('hides the WhatsApp button and explains when the order has no WhatsApp link', () => {
    saveLastOrder({ order: placedOrder(), waUrl: null })
    renderSuccess()
    expect(screen.queryByRole('button', { name: 'Open WhatsApp again' })).toBeNull()
    expect(screen.getByText(/WhatsApp is not available for this order/)).toBeInTheDocument()
  })

  it('forgets the stored order when the visitor continues shopping', async () => {
    const user = userEvent.setup()
    saveLastOrder({ order: placedOrder(), waUrl: null })
    renderSuccess()
    await user.click(screen.getByRole('link', { name: 'Continue shopping' }))
    expect(sessionStorage.getItem(LAST_ORDER_KEY)).toBeNull()
    expect(screen.getByText('products page')).toBeInTheDocument()
  })
})
