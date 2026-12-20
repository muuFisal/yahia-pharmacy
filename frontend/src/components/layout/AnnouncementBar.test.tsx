import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AnnouncementBar } from './AnnouncementBar'

describe('AnnouncementBar', () => {
  it('renders_html_like_announcement_as_text', () => {
    const raw = '<img src=x onerror=alert(1)>&lt;script&gt;'
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: true, announcementItems: [raw] },
    })
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    expect(container.textContent).toContain(raw)
  })

  it('renders_the_enabled_items_joined_in_order', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: true, announcementItems: ['First offer', 'Second offer'] },
    })
    expect(container.textContent).toContain('First offer')
    expect(container.textContent).toContain('Second offer')
    expect(container.textContent).not.toContain('\u{1F48A}')
  })

  it('is_hidden_when_the_backend_disables_it', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: false, announcementItems: ['Hidden offer'] },
    })
    expect(container.querySelector('.announcement-marquee')).toBeNull()
    expect(container.textContent).not.toContain('Hidden offer')
  })

  it('is_hidden_when_enabled_without_items', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: true, announcementItems: [] },
    })
    expect(container.querySelector('.announcement-marquee')).toBeNull()
  })

  it('renders_nothing_without_settings', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, { settings: null })
    expect(container.querySelector('.announcement-marquee')).toBeNull()
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('renders_nothing_when_the_backend_did_not_say_enabled', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, { settings: { announcementItems: ['Offer'] } })
    expect(container.querySelector('.announcement-marquee')).toBeNull()
    expect(container.textContent).not.toContain('Offer')
  })

  it('drops_javascript_social_link', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: true, announcementItems: ['Offer'], socialLinks: { facebook: 'javascript:alert(1)', instagram: 'https://instagram.com/x' } },
    })
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(hrefs).not.toContain('javascript:alert(1)')
    expect(hrefs).toContain('https://instagram.com/x')
  })

  it('external_links_have_noopener', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementEnabled: true, announcementItems: ['Offer'], socialLinks: { instagram: 'https://instagram.com/x', whatsapp: '01012345678' } },
    })
    const anchors = container.querySelectorAll('a')
    expect(anchors.length).toBe(2)
    anchors.forEach((a) => {
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      expect(a.getAttribute('target')).toBe('_blank')
    })
  })
})
