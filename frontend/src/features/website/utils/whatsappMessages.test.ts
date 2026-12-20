import { describe, expect, it } from 'vitest'
import i18n from '../../../lib/i18n'
import { buildContactMessage, buildConsultationMessage, buildPrescriptionMessage } from './whatsappMessages'

describe('whatsapp messages from the settings templates', () => {
  it('greets with the contact template, filling only {brand} and {name}, in both languages', async () => {
    for (const lng of ['en', 'ar']) {
      await i18n.changeLanguage(lng)
      const t = i18n.getFixedT(lng)
      const contact = buildContactMessage(t, {
        greeting: 'Hi {brand}, {name} here {number}',
        brand: 'Acme Rx',
        name: ' A ',
        phone: '010',
        message: 'hi',
      })
      expect(contact.split('\n')[0]).toBe('Hi Acme Rx, A here {number}')
      expect(contact).toContain(t('common:whatsapp.contact.message', { message: 'hi' }))
    }
  })

  it('without a greeting template the contact message starts with the details (no invented greeting)', () => {
    const t = i18n.getFixedT('en')
    const contact = buildContactMessage(t, { brand: 'Acme Rx', name: 'A', phone: '010', message: 'hi' })
    expect(contact.split('\n')[0]).toBe(t('common:whatsapp.contact.name', { name: 'A' }))
    expect(contact).not.toContain('Acme Rx')
  })

  it('returns null for a missing prescription or consultation template', () => {
    expect(buildPrescriptionMessage(undefined, 'Acme')).toBeNull()
    expect(buildConsultationMessage({ prescription: 'x' }, 'Acme')).toBeNull()
    expect(buildPrescriptionMessage({ prescription: 'Send to {brand}' }, 'Acme')).toBe('Send to Acme')
  })
})
