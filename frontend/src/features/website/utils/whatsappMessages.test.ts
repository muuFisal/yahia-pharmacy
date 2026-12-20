import { describe, expect, it } from 'vitest'
import i18n from '../../../lib/i18n'
import { buildContactMessage, buildOrderMessage } from './whatsappMessages'

import type { StorefrontProductCard } from '../catalog/api/catalog.types'

const product: StorefrontProductCard = {
  id: 1, slug: 'panadol', sku: 'P-000001', name_display: 'Panadol', brand_display: null, image_url: null,
  price: '10.00', compare_at_price: '12.50', discount_percent: 20, is_offer: true, badge: 'discount',
  in_stock: true, requires_prescription: false, category: { slug: 'pain', name_display: 'Pain' }, path: '/products/panadol',
}

describe('whatsapp message greetings', () => {
  it('name the brand passed from the settings, in both languages', async () => {
    for (const lng of ['en', 'ar']) {
      await i18n.changeLanguage(lng)
      const t = i18n.getFixedT(lng)
      const order = buildOrderMessage(t, { brand: 'Acme Rx', product, currency: 'EGP', locale: lng })
      const contact = buildContactMessage(t, { brand: 'Acme Rx', name: 'A', phone: '010', message: 'hi' })
      expect(order.split('\n')[0]).toContain('Acme Rx')
      expect(contact.split('\n')[0]).toContain('Acme Rx')
      expect(order).not.toContain('{{brand}}')
      expect(order).toContain('P-000001')
      expect(order).toContain('EGP')
    }
  })
})
