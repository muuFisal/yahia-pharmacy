import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import ContactPage from './ContactPage'

afterEach(() => {
  vi.restoreAllMocks()
})

const fillAndSubmit = () => {
  fireEvent.change(screen.getByPlaceholderText(i18n.t('static:contact.namePlaceholder')), {
    target: { value: 'Ahmed Ali' },
  })
  fireEvent.change(screen.getByPlaceholderText(i18n.t('static:contact.phonePlaceholder')), {
    target: { value: '01099998888' },
  })
  fireEvent.change(screen.getByPlaceholderText(i18n.t('static:contact.messagePlaceholder')), {
    target: { value: 'Do you have insulin & syringes?' },
  })
  fireEvent.submit(screen.getByRole('button', { name: i18n.t('static:contact.submit') }).closest('form')!)
}

describe('ContactPage', () => {
  it('opens WhatsApp with the encoded inquiry and clears the form when a phone is configured', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<ContactPage />, { language: 'en', settings: { ordersWhatsappPhone: '01011111111' } })
    fillAndSubmit()

    expect(openSpy).toHaveBeenCalledTimes(1)
    const [url, target, features] = openSpy.mock.calls[0]
    expect(String(url).startsWith('https://wa.me/201011111111?text=')).toBe(true)
    const text = decodeURIComponent(String(url).split('?text=')[1])
    expect(text).toContain('Ahmed Ali')
    expect(text).toContain('01099998888')
    expect(text).toContain('Do you have insulin & syringes?')
    expect(target).toBe('_blank')
    expect(features).toBe('noopener,noreferrer')
    expect(screen.getByPlaceholderText(i18n.t('static:contact.namePlaceholder'))).toHaveValue('')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('does not open WhatsApp, keeps the form and shows the not-configured error without a phone', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<ContactPage />, { language: 'en' })
    fillAndSubmit()

    expect(openSpy).not.toHaveBeenCalled()
    expect(screen.getByPlaceholderText(i18n.t('static:contact.namePlaceholder'))).toHaveValue('Ahmed Ali')
    expect(screen.getByPlaceholderText(i18n.t('static:contact.messagePlaceholder'))).toHaveValue(
      'Do you have insulin & syringes?',
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('common:whatsapp.notConfigured'))
  })

  it('starts the inquiry with the settings greeting (brand and name filled in)', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<ContactPage />, {
      language: 'en',
      settings: { ordersWhatsappPhone: '01011111111', messaging: { contactGreeting: 'Hello {brand}, I am {name} {number}' } },
    })
    fillAndSubmit()
    const text = decodeURIComponent(String(openSpy.mock.calls[0][0]).split('?text=')[1])
    expect(text.split('\n')[0]).toBe('Hello Test Pharmacy, I am Ahmed Ali {number}')
  })

  it('shows the contact copy from the settings and the WhatsApp card only with a consultation template', () => {
    renderWithProviders(<ContactPage />, {
      language: 'en',
      settings: {
        contactPage: { title: 'Talk to Acme', subtitle: 'Sub from settings', whatsappCardTitle: 'Card title', whatsappCardSubtitle: 'Card sub' },
        messaging: { consultation: 'Ask {brand}' },
      },
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Talk to Acme')
    expect(screen.getByText('Sub from settings')).toBeInTheDocument()
    expect(screen.getByText('Card title')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: new RegExp(i18n.t('static:contact.whatsappButton')) })).toBeInTheDocument()
  })

  it('without settings shows a neutral heading, no subtitle and no WhatsApp card', () => {
    renderWithProviders(<ContactPage />, { language: 'en', settings: null })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(i18n.t('static:contact.heading'))
    expect(screen.queryByRole('button', { name: new RegExp(i18n.t('static:contact.whatsappButton')) })).toBeNull()
  })
})
