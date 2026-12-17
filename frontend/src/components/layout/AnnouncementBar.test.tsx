import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AnnouncementBar } from './AnnouncementBar'

describe('AnnouncementBar', () => {
  it('renders_html_like_announcement_as_text', () => {
    const raw = '<img src=x onerror=alert(1)>&lt;script&gt;'
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { announcementText: raw },
    })
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    expect(container.textContent).toContain(raw)
  })

  it('falls_back_to_translated_texts', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, { settings: null })
    expect(container.textContent).toContain('صيدلية يحيى')
  })

  it('drops_javascript_social_link', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { socialLinks: { facebook: 'javascript:alert(1)', instagram: 'https://instagram.com/x' } },
    })
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(hrefs).not.toContain('javascript:alert(1)')
    expect(hrefs).toContain('https://instagram.com/x')
  })

  it('external_links_have_noopener', () => {
    const { container } = renderWithProviders(<AnnouncementBar />, {
      settings: { socialLinks: { instagram: 'https://instagram.com/x', whatsapp: '01012345678' } },
    })
    const anchors = container.querySelectorAll('a')
    expect(anchors.length).toBe(2)
    anchors.forEach((a) => {
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      expect(a.getAttribute('target')).toBe('_blank')
    })
  })
})
