import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import type { StorefrontSettings } from '../../../../app/context'
import i18n from '../../../../lib/i18n'
import { mapStorefrontSettings } from '../../settings/storefrontSettings.mapper'
import { HeroSection } from './HeroSection'
import { PrescriptionBanner } from './PrescriptionBanner'
import { TrustFeatures } from './TrustFeatures'
import { AboutUsSection } from './AboutUsSection'

const seeded = (over: Record<string, unknown> = {}): StorefrontSettings =>
  mapStorefrontSettings({
    home: {
      hero: {
        visible: true,
        badge: 'Badge X',
        title_line1: 'Line One',
        title_line2: 'Line Two',
        subtitle: 'Sub X',
        cta_primary_label: 'Primary X',
        cta_secondary_label: 'Secondary X',
        highlights: [{ icon: 'verified', title: 'HL Title', subtitle: 'HL Sub' }],
        card_title: 'Card X',
        card_description: 'Card Desc',
        trusted_value: '+99',
        trusted_label: 'Happy',
      },
      hero_image_url: null,
      prescription_banner: {
        visible: true, pill: 'Pill X', title: 'Banner X', subtitle: 'BSub', checks: [{ text: 'Check 1' }, { text: 'Check 2' }], cta_label: 'Banner CTA',
      },
      trust_features: { visible: true, items: [{ icon: 'chat', title: 'Trust 1', description: 'TD 1' }, { icon: 'verified_user', title: 'Trust 2', description: 'TD 2' }] },
      about: {
        visible: true, pill: 'About Pill', title: 'About Title', subtitle: 'About Sub', description: 'About Desc',
        years_value: '12+', years_title: 'Years', years_subtitle: 'Certified', badge: 'Auth Badge', cta_label: 'About CTA',
        stats: [], features: [{ icon: 'verified', title: 'Feat 1', description: 'FD 1' }],
      },
      about_image_url: null,
      ...over,
    },
  })

describe('home sections read from settings', () => {
  it('Hero renders settings copy, highlights and the placeholder when no image', () => {
    renderWithProviders(<HeroSection />, { settings: seeded() })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Line One')
    expect(screen.getByText('Line Two')).toBeInTheDocument()
    expect(screen.getByText('HL Title')).toBeInTheDocument()
    expect(screen.getByText('Primary X')).toBeInTheDocument()
    expect(screen.getByText('+99')).toBeInTheDocument()
    expect(screen.getByTestId('section-image-placeholder')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })

  it('Hero uses hero_image_url when present', () => {
    renderWithProviders(<HeroSection />, { settings: seeded({ hero_image_url: 'https://cdn.test/h.png' }) })
    expect(document.querySelector('img')).toHaveAttribute('src', 'https://cdn.test/h.png')
    expect(screen.queryByTestId('section-image-placeholder')).toBeNull()
  })

  it('Hero, banner, trust and about render nothing when visible=false', () => {
    const hidden = seeded({
      hero: { visible: false, badge: 'Hidden Badge' },
      prescription_banner: { visible: false, title: 'Hidden Banner' },
      trust_features: { visible: false, items: [{ icon: 'chat', title: 'Hidden Trust' }] },
      about: { visible: false, title: 'Hidden About' },
    })
    const { container } = renderWithProviders(
      <>
        <HeroSection />
        <PrescriptionBanner />
        <TrustFeatures />
        <AboutUsSection />
      </>,
      { settings: hidden },
    )
    expect(container.querySelector('section')).toBeNull()
  })

  it('Banner renders every check', () => {
    renderWithProviders(<PrescriptionBanner />, { settings: seeded() })
    expect(screen.getByText('Banner X')).toBeInTheDocument()
    expect(screen.getByText('Check 1')).toBeInTheDocument()
    expect(screen.getByText('Check 2')).toBeInTheDocument()
    expect(screen.getByText('Banner CTA')).toBeInTheDocument()
  })

  it('Trust renders the list and nothing without items or settings', () => {
    renderWithProviders(<TrustFeatures />, { settings: seeded() })
    expect(screen.getByText('Trust 1')).toBeInTheDocument()
    expect(screen.getByText('TD 2')).toBeInTheDocument()
  })

  it('Trust renders nothing when the home group is missing', () => {
    const { container } = renderWithProviders(<TrustFeatures />, { settings: null })
    expect(container.querySelector('section')).toBeNull()
  })

  it('About renders settings copy, features and the placeholder image', () => {
    renderWithProviders(<AboutUsSection />, { settings: seeded() })
    expect(screen.getByText('About Title')).toBeInTheDocument()
    expect(screen.getByText('Feat 1')).toBeInTheDocument()
    expect(screen.getByText('12+')).toBeInTheDocument()
    expect(screen.getByText('Auth Badge')).toBeInTheDocument()
    expect(screen.getByTestId('section-image-placeholder')).toBeInTheDocument()
  })

  it('RTL: renders Arabic fallback copy from the neutral keys', async () => {
    await i18n.changeLanguage('ar')
    renderWithProviders(<PrescriptionBanner />, { settings: null, language: 'ar' })
    expect(screen.getByText(i18n.t('home:fallback.prescription.title', { lng: 'ar' }))).toBeInTheDocument()
  })

  it('API down: sections fall back to neutral brand-free copy without images', async () => {
    await i18n.changeLanguage('en')
    const { container } = renderWithProviders(
      <>
        <HeroSection />
        <PrescriptionBanner />
        <AboutUsSection />
      </>,
      { settings: null, language: 'en' },
    )
    expect(container.querySelectorAll('section')).toHaveLength(3)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(i18n.t('home:fallback.hero.titleLine1', { lng: 'en' }))
    expect(document.querySelector('img')).toBeNull()
    expect(container.textContent).not.toMatch(/yahia/i)
  })
})
