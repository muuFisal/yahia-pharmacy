import { describe, expect, it } from 'vitest'
import { mapStorefrontSettings } from './storefrontSettings.mapper'
import type { StorefrontSettingsResponse } from './storefrontSettings.types'

const FULL: StorefrontSettingsResponse = {
  identity: {
    brand_name_display: 'Yahia Pharmacy',
    short_description_display: 'Care you trust',
    tagline_display: 'Dr. Doctor',
    logo_light_url: 'https://cdn.test/logo-light.png',
    logo_dark_url: 'https://cdn.test/logo-dark.png',
    favicon_url: 'https://cdn.test/favicon.ico',
    colors: {
      light: { primary: '#112233', error: '#DC2626', notAKey: '#000001' },
      dark: { primary: '#445566' },
    },
    font: 'tajawal',
    roundness: '0.75rem',
  },
  contact: {
    phones: ['01012345678', ' ', '0223456789'],
    email: 'hello@yahia.test',
    address_display: '12 Nile St',
    map_url: 'https://maps.test/x',
    working_hours_display: '9 to 9',
    social: { facebook: 'https://facebook.com/y', x: 'https://x.com/y', whatsapp: '01012345678', tiktok: null },
  },
  seo: {
    title_template_display: '%s | Yahia',
    default_title_display: 'Yahia',
    default_description_display: 'Online pharmacy',
    og_image_url: 'https://cdn.test/og.png',
    pages_display: { home: { title: 'Home', description: '' } },
    google_analytics_id: 'G-ABC123',
    search_console_verification: null,
  },
  platform: {
    orders_whatsapp_phone: '01099998888',
    default_delivery_fee: '25.00',
    min_order_amount: '100.50',
    currency_label_display: 'EGP',
    orders_enabled: false,
    orders_disabled_message_display: 'Back soon',
  },
  announcement: { enabled: true, items_display: ['Free delivery', '  ', 'New branch'] },
}

describe('mapStorefrontSettings', () => {
  it('maps_every_group_to_the_storefront_fields', () => {
    const s = mapStorefrontSettings(FULL)
    expect(s).toMatchObject({
      brandName: 'Yahia Pharmacy',
      shortDescription: 'Care you trust',
      tagline: 'Dr. Doctor',
      logo: 'https://cdn.test/logo-light.png',
      logoDark: 'https://cdn.test/logo-dark.png',
      favicon: 'https://cdn.test/favicon.ico',
      fontFamily: 'tajawal',
      roundness: '0.75rem',
      contactEmail: 'hello@yahia.test',
      contactPhone: '01012345678',
      contactPhones: ['01012345678', '0223456789'],
      address: '12 Nile St',
      mapUrl: 'https://maps.test/x',
      workingHours: '9 to 9',
      metaDescription: 'Online pharmacy',
      ordersWhatsappPhone: '01099998888',
      ordersEnabled: false,
      ordersDisabledMessage: 'Back soon',
      currencyLabel: 'EGP',
      defaultDeliveryFee: 25,
      minOrderAmount: 100.5,
      announcementEnabled: true,
      announcementItems: ['Free delivery', 'New branch'],
    })
    expect(s.colors).toEqual({ light: { primary: '#112233', error: '#DC2626' }, dark: { primary: '#445566' } })
    expect(s.socialLinks).toEqual({
      facebook: 'https://facebook.com/y',
      instagram: null,
      tiktok: null,
      youtube: null,
      xUrl: 'https://x.com/y',
      linkedin: null,
      whatsapp: '01012345678',
    })
    expect(s.seo).toEqual({
      titleTemplate: '%s | Yahia',
      defaultTitle: 'Yahia',
      defaultDescription: 'Online pharmacy',
      ogImage: 'https://cdn.test/og.png',
      pages: { home: { title: 'Home', description: undefined } },
      googleAnalyticsId: 'G-ABC123',
      searchConsoleVerification: undefined,
    })
  })

  it('tolerates_missing_groups_so_frontend_defaults_apply', () => {
    for (const input of [undefined, null, {}]) {
      const s = mapStorefrontSettings(input)
      expect(s.brandName).toBeUndefined()
      expect(s.colors).toBeUndefined()
      expect(s.socialLinks).toBeUndefined()
      expect(s.seo).toBeUndefined()
      expect(s.ordersEnabled).toBeUndefined()
      expect(s.announcementEnabled).toBeUndefined()
      expect(s.announcementItems).toEqual([])
      expect(s.contactPhones).toEqual([])
    }
  })

  it('treats_empty_values_and_php_empty_arrays_as_missing', () => {
    const s = mapStorefrontSettings({
      identity: { brand_name_display: '', logo_light_url: null, colors: {} },
      contact: { social: [], phones: [] },
      seo: { pages_display: [] },
      platform: { default_delivery_fee: 'abc' },
    })
    expect(s.brandName).toBeUndefined()
    expect(s.logo).toBeUndefined()
    expect(s.colors).toBeUndefined()
    expect(s.socialLinks).toBeUndefined()
    expect(s.seo?.pages).toEqual({})
    expect(s.defaultDeliveryFee).toBeUndefined()
  })
})
