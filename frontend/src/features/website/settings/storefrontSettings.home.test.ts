import { describe, expect, it } from 'vitest'
import { mapStorefrontSettings } from './storefrontSettings.mapper'

describe('mapStorefrontSettings home group', () => {
  it('leaves home undefined when the backend did not send it', () => {
    expect(mapStorefrontSettings({}).home).toBeUndefined()
    expect(mapStorefrontSettings(null).home).toBeUndefined()
  })

  it('maps every section, defaulting visible to true and blanks to undefined', () => {
    const { home } = mapStorefrontSettings({
      home: {
        hero: {
          badge: ' Open ',
          title_line1: 'One',
          title_line2: null,
          highlights: [{ icon: 'verified', title: 'Fast', subtitle: null }, { icon: 'x', title: null, subtitle: null }],
          trusted_value: '+25,000',
        },
        hero_image_url: 'https://cdn.test/hero.png',
        prescription_banner: { visible: false, checks: [{ text: 'A' }, { text: null }, { text: ' ' }] },
        trust_features: { items: [{ icon: 'chat', title: 'T', description: 'D' }] },
        about: {
          years_value: '12+',
          stats: [{ value: '24/7', label: 'Delivery' }],
          features: [{ icon: 'verified', title: 'F', description: null }],
        },
        about_image_url: null,
      },
    })
    expect(home?.hero).toMatchObject({
      visible: true,
      badge: 'Open',
      titleLine1: 'One',
      titleLine2: undefined,
      trustedValue: '+25,000',
      highlights: [{ icon: 'verified', title: 'Fast', subtitle: undefined }],
    })
    expect(home?.heroImageUrl).toBe('https://cdn.test/hero.png')
    expect(home?.prescriptionBanner).toMatchObject({ visible: false, checks: ['A'] })
    expect(home?.trustFeatures?.items).toEqual([{ icon: 'chat', title: 'T', description: 'D' }])
    expect(home?.about).toMatchObject({ visible: true, yearsValue: '12+', stats: [{ value: '24/7', label: 'Delivery' }] })
    expect(home?.about?.features).toEqual([{ icon: 'verified', title: 'F', description: undefined }])
    expect(home?.aboutImageUrl).toBeUndefined()
    expect(home?.hero?.ctaPrimaryLabel).toBeUndefined()
  })

  it('tolerates garbage lists', () => {
    const { home } = mapStorefrontSettings({ home: { trust_features: { items: 'nope' as never } } })
    expect(home?.trustFeatures?.items).toEqual([])
  })

  it('gives list items with an empty or invalid icon the neutral default icon', () => {
    const { home } = mapStorefrontSettings({
      home: {
        trust_features: { items: [{ icon: '', title: 'A' }, { icon: 'Bad Icon!', title: 'B' }, { title: 'C' }, { icon: 'chat', title: 'D' }] },
      },
    })
    expect(home?.trustFeatures?.items.map((i) => i.icon)).toEqual(['check_circle', 'check_circle', 'check_circle', 'chat'])
  })
})
