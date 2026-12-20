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

  it('maps_the_phase6_identity_contact_and_platform_keys', () => {
    const s = mapStorefrontSettings({
      identity: { logo_icon_url: 'https://cdn.test/i.png', footer_credit_display: 'Credit' },
      contact: {
        page_title_display: 'Title',
        page_subtitle_display: 'Sub',
        whatsapp_card_title_display: 'Card',
        whatsapp_card_subtitle_display: '',
      },
      platform: {
        currency_code: 'EGP',
        business_timezone: 'Africa/Cairo',
        delivery_note_display: 'Delivery',
        estimate_note_display: 'Estimate',
        stock_label_display: 'Stock',
      },
    })
    expect(s).toMatchObject({
      logoIcon: 'https://cdn.test/i.png',
      footerCredit: 'Credit',
      contactPage: { title: 'Title', subtitle: 'Sub', whatsappCardTitle: 'Card', whatsappCardSubtitle: undefined },
      currencyCode: 'EGP',
      businessTimezone: 'Africa/Cairo',
      deliveryNote: 'Delivery',
      estimateNote: 'Estimate',
      stockLabel: 'Stock',
    })
    expect(mapStorefrontSettings({ platform: { currency_code: 'egp' } }).currencyCode).toBeUndefined()
  })

  it('maps_menus_dropping_unsafe_or_incomplete_links_and_empty_columns', () => {
    const link = (label: string | null, type: string, href: string | null) => ({ label, type, value: href, href, icon: 'home' })
    const s = mapStorefrontSettings({
      navigation: {
        header_links: {
          visible: true,
          items: [
            link('Home', 'route', '/'),
            link('Out', 'url', 'https://partner.example.org'),
            link('Http', 'url', 'http://partner.example.org'),
            link('Js', 'url', 'javascript:alert(1)'),
            link('Protocol relative', 'route', '//evil.example.org'),
            link('Odd type', 'mailto', '/x'),
            link(null, 'route', '/products'),
            link('No href', 'page', null),
          ],
        },
        footer_columns: {
          visible: true,
          items: [
            { title: 'Help', links: [link('Privacy', 'page', '/privacy')] },
            { title: 'Dead', links: [link('Js', 'url', 'javascript:x')] },
            { title: 'Empty', links: [] },
          ],
        },
      },
    })
    expect(s.navigation?.headerLinks).toEqual([
      { label: 'Home', type: 'route', href: '/', icon: 'home' },
      { label: 'Out', type: 'url', href: 'https://partner.example.org', icon: 'home' },
    ])
    expect(s.navigation?.footerColumns).toEqual([
      { title: 'Help', links: [{ label: 'Privacy', type: 'page', href: '/privacy', icon: 'home' }] },
    ])
  })

  it('hides_a_menu_marked_invisible', () => {
    const s = mapStorefrontSettings({
      navigation: {
        header_links: { visible: false, items: [{ label: 'Home', type: 'route', href: '/' }] },
        footer_columns: { visible: false, items: [{ title: 'Help', links: [{ label: 'FAQ', type: 'route', href: '/faq' }] }] },
      },
    })
    expect(s.navigation).toEqual({ headerLinks: [], footerColumns: [] })
  })

  it('maps_messaging_templates_and_blank_ones_as_missing', () => {
    const s = mapStorefrontSettings({
      messaging: {
        prescription_message_display: 'Rx {brand}',
        consultation_message_display: '  ',
        contact_greeting_display: 'Hi {brand} {name}',
        order_greeting_display: 'Order {number}',
        order_prescription_line_display: 'Rx line',
        floating_label_display: 'Chat',
      },
    })
    expect(s.messaging).toEqual({
      prescription: 'Rx {brand}',
      consultation: undefined,
      contactGreeting: 'Hi {brand} {name}',
      orderGreeting: 'Order {number}',
      orderPrescriptionLine: 'Rx line',
      floatingLabel: 'Chat',
    })
    expect(mapStorefrontSettings({}).messaging).toBeUndefined()
    expect(mapStorefrontSettings({}).navigation).toBeUndefined()
  })

  it('maps_the_home_order_limits_and_sort', () => {
    const s = mapStorefrontSettings({
      home: {
        sections_order: ['about', 'hero', 'about', 'nope', 7],
        offers_section: { visible: true, limit: 12 },
        products_section: { visible: true, limit: 0, sort: 'newest' },
      },
    })
    expect(s.home?.sectionsOrder).toEqual([
      'about', 'hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'trust_features',
    ])
    expect(s.home?.offersSection?.limit).toBe(12)
    expect(s.home?.productsSection).toMatchObject({ limit: undefined, sort: 'newest' })
  })

  it('maps_the_privacy_group', () => {
    expect(
      mapStorefrontSettings({
        privacy: {
          consent_enabled: true,
          consent_text_display: ' We measure visits. ',
          accept_label_display: 'OK',
          decline_label_display: '',
          policy_page: 'privacy-policy',
          policy_path: '/privacy',
        },
      }).privacy,
    ).toEqual({ consentEnabled: true, text: 'We measure visits.', acceptLabel: 'OK', declineLabel: undefined, policyPath: '/privacy' })
    expect(mapStorefrontSettings({}).privacy).toBeUndefined()
    expect(mapStorefrontSettings({ privacy: { consent_enabled: 'yes' as unknown as boolean } }).privacy?.consentEnabled).toBe(false)
  })

  it.each(['//evil.test/x', '/\\evil', 'https://evil.test', 'javascript:alert(1)', null])(
    'drops_an_unsafe_policy_path %j',
    (policyPath) => {
      expect(mapStorefrontSettings({ privacy: { consent_enabled: true, policy_path: policyPath } }).privacy?.policyPath)
        .toBeUndefined()
    },
  )
})
