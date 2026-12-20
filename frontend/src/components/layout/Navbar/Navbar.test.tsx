import { describe, it, expect } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useNavigate } from 'react-router-dom'
import { renderWithProviders } from '../../../test/renderWithProviders'
import i18n from '../../../lib/i18n'
import Navbar from './Navbar'

const Harness = () => {
  const navigate = useNavigate()
  return (
    <>
      <Navbar />
      <button onClick={() => navigate('/elsewhere')}>go-elsewhere</button>
      <button onClick={() => navigate('/')}>go-home</button>
    </>
  )
}

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: i18n.t('common:nav.openMenu') }))
  return screen.getByTestId('mobile-menu')
}

describe('Navbar', () => {
  it('closes the mobile menu after navigating', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Navbar />, { route: '/', language: 'en' })
    const menu = await openMenu(user)
    expect(menu).toHaveClass('pointer-events-auto')
    expect(menu).not.toHaveAttribute('inert')
    expect(screen.getAllByRole('button', { name: i18n.t('common:nav.closeMenu') })[0]).toHaveAttribute('aria-expanded', 'true')

    await user.click(within(menu).getByRole('link', { name: (name) => name.endsWith(i18n.t('common:nav.products')) }))

    expect(menu).toHaveClass('pointer-events-none')
    expect(menu).toHaveAttribute('aria-hidden', 'true')
    expect(menu).toHaveAttribute('inert')
  })

  it('exposes aria-expanded and swaps the hamburger label between open and close', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Navbar />, { route: '/', language: 'en' })
    const toggle = screen.getByRole('button', { name: i18n.t('common:nav.openMenu') })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByTestId('mobile-menu')).toHaveAttribute('inert')

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAccessibleName(i18n.t('common:nav.closeMenu'))
    expect(screen.getByTestId('mobile-menu')).not.toHaveAttribute('inert')
  })

  it('closes the menu when the route changes without a link click', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { route: '/', language: 'en' })
    const menu = await openMenu(user)
    expect(menu).toHaveAttribute('aria-hidden', 'false')

    await user.click(screen.getByText('go-elsewhere'))

    expect(menu).toHaveAttribute('aria-hidden', 'true')
    expect(menu).toHaveClass('pointer-events-none')
  })

  it('does not reopen the menu when returning to the path it was opened on', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { route: '/', language: 'en' })
    const menu = await openMenu(user)

    await user.click(screen.getByText('go-elsewhere'))
    await user.click(screen.getByText('go-home'))

    expect(menu).toHaveAttribute('aria-hidden', 'true')
    expect(menu).toHaveClass('pointer-events-none')
  })

  it('shows the cart icon next to the language and theme switchers', () => {
    renderWithProviders(<Navbar />, { route: '/', language: 'en' })
    expect(screen.getByRole('button', { name: i18n.t('cart:open') })).toBeInTheDocument()
  })
})
