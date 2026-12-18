import { describe, expect, it } from 'vitest'
import i18n from '../../../lib/i18n'
import { buildContactMessage, buildOrderMessage } from './whatsappMessages'

describe('whatsapp message greetings', () => {
  it('name the brand passed from the settings, in both languages', async () => {
    for (const lng of ['en', 'ar']) {
      await i18n.changeLanguage(lng)
      const t = i18n.getFixedT(lng)
      const order = buildOrderMessage(t, { brand: 'Acme Rx', productName: 'Panadol', price: 10 })
      const contact = buildContactMessage(t, { brand: 'Acme Rx', name: 'A', phone: '010', message: 'hi' })
      expect(order.split('\n')[0]).toContain('Acme Rx')
      expect(contact.split('\n')[0]).toContain('Acme Rx')
      expect(order).not.toContain('{{brand}}')
    }
  })
})
