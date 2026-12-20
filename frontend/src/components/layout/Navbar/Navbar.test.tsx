import { describe, it, expect } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useNavigate } from 'react-router-dom'
import { renderWithProviders } from '../../../test/renderWithProviders'
import i18n from '../../../lib/i18n'
import { mapStorefrontSettings } from '../../../features/website/settings/storefrontSettings.mapper'
import Navbar from './Navbar'

const link = (label: string, type: string, href: string, icon: string | null = null) => ({ label, type, value: href, href, icon })
const settings = mapStorefrontSettings({
  navigation: {
    header_links: {
      visible: true,
      items: [
        link('Start', 'route', '/', 'home'),
        link('Shop', 'route', '/products', 'medication'),
        link('Privacy', 'page', '/privacy'),
        link('Partner', 'url', 'https://partner.example.org/x'),
      ],
    },
  },
})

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
    renderWithProviders(<Navbar />, { route: '/', language: 'en', settings })
    const menu = await openMenu(user)
    expect(menu).toHaveClass('pointer-events-auto')
    expect(menu).not.toHaveAttribute('inert')
    expect(screen.getAllByRole('button', { name: i18n.t('common:nav.closeMenu') })[0]).toHaveAttribute('aria-expanded', 'true')

    // The icon ligature is aria-hidden, so the link's accessible name is exactly its label.
    await user.click(within(menu).getByRole('link', { name: 'Shop' }))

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
    renderWithProviders(<Navbar />, { route: '/', language: 'en', settings: mapStorefrontSettings({ platform: { orders_enabled: true } }) })
    expect(screen.getByRole('button', { name: i18n.t('cart:open') })).toBeInTheDocument()
  })

  it('renders the header menu from navigation.header_links, in order', () => {
    renderWithProviders(<Navbar />, { route: '/', language: 'en', settings })
    const desktop = screen.getAllByRole('link', { name: 'Shop', hidden: true })
    expect(desktop[0]).toHaveAttribute('href', '/products')
    const menu = screen.getByTestId('mobile-menu')
    expect(within(menu).getAllByRole('link', { hidden: true }).map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/',
      '/products',
      '/privacy',
      'https://partner.example.org/x',
    ])
  })

  it('test_external_menu_links_are_safe', () => {
    const unsafe = mapStorefrontSettings({
      navigation: {
        header_links: {
          visible: true,
          items: [
            link('Partner', 'url', 'https://partner.example.org/x'),
            link('Plain', 'url', 'http://partner.example.org/x'),
            link('Script', 'url', 'javascript:alert(1)'),
            link('Data', 'url', 'data:text/html,<b>x</b>'),
            link('Proto', 'route', '//evil.example.org'),
            link('Slash', 'page', '/\\evil.example.org'),
          ],
        },
      },
    })
    const { container } = renderWithProviders(<Navbar />, { route: '/', language: 'en', settings: unsafe })
    const external = screen.getAllByRole('link', { name: 'Partner', hidden: true })
    external.forEach((a) => {
      expect(a).toHaveAttribute('href', 'https://partner.example.org/x')
      expect(a).toHaveAttribute('target', '_blank')
      expect(a).toHaveAttribute('rel', 'noopener noreferrer')
    })
    for (const label of ['Plain', 'Script', 'Data', 'Proto', 'Slash']) expect(screen.queryByText(label)).toBeNull()
    const hrefs = Array.from(container.ownerDocument.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.filter((h) => !h.startsWith('/') && !h.startsWith('https://'))).toEqual([])
    expect(hrefs.filter((h) => h.startsWith('//'))).toEqual([])
  })

  it('renders no menu links without navigation settings', () => {
    renderWithProviders(<Navbar />, { route: '/', language: 'en', settings: null })
    // Only the brand links (desktop + drawer) remain.
    expect(screen.getAllByRole('link', { hidden: true }).map((a) => a.getAttribute('href'))).toEqual(['/', '/'])
  })

  it('uses the logo icon, the dark logo in dark mode, and a neutral icon without any image', () => {
    const { unmount } = renderWithProviders(<Navbar />, {
      language: 'en',
      settings: { logo: 'https://cdn.test/l.png', logoDark: 'https://cdn.test/d.png', logoIcon: 'https://cdn.test/i.png' },
    })
    expect(screen.getAllByRole('img', { name: 'Test Pharmacy', hidden: true })[0]).toHaveAttribute('src', 'https://cdn.test/i.png')
    unmount()
    const dark = renderWithProviders(<Navbar />, {
      language: 'en',
      theme: 'dark',
      settings: { logo: 'https://cdn.test/l.png', logoDark: 'https://cdn.test/d.png' },
    })
    expect(screen.getAllByRole('img', { name: 'Test Pharmacy', hidden: true })[0]).toHaveAttribute('src', 'https://cdn.test/d.png')
    dark.unmount()
    renderWithProviders(<Navbar />, { language: 'en', settings: null })
    expect(screen.getAllByTestId('brand-mark-fallback').length).toBeGreaterThan(0)
    expect(document.querySelector('img')).toBeNull()
  })
})
