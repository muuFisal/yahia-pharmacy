import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import i18n from '../../../../lib/i18n'
import type { FaqGroup } from '../api/content.types'
import { matchesQuery, normalizeSearch } from '../lib/normalizeSearch'

const api = vi.hoisted(() => ({ faqs: vi.fn() }))
vi.mock('../api/content.api', () => ({ contentApi: { faqs: api.faqs, page: vi.fn(), pageLinks: vi.fn() } }))

import FaqPage from './FaqPage'

const groups: FaqGroup[] = [
  {
    id: 1,
    name_display: 'Ordering',
    faqs: [
      { id: 1, question_display: 'How do I order?', answer_display: 'Use WhatsApp.' },
      { id: 2, question_display: 'Delivery time?', answer_display: 'Two hours.' },
    ],
  },
  { id: null, name_display: null, faqs: [{ id: 3, question_display: 'Do you sell insulin?', answer_display: 'Yes, refrigerated.' }] },
]

const renderFaq = () => renderWithProviders(<FaqPage />, { language: 'en' })

beforeEach(async () => {
  api.faqs.mockReset()
  await i18n.changeLanguage('en')
})

describe('FaqPage', () => {
  it('groups questions by category and labels the uncategorized group', async () => {
    api.faqs.mockResolvedValue(groups)
    renderFaq()
    expect(await screen.findByRole('heading', { level: 2, name: 'Ordering' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: i18n.t('content:faq.general', { lng: 'en' }) })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(3)
  })

  it('toggles an answer with the keyboard and keeps aria-expanded in sync', async () => {
    api.faqs.mockResolvedValue(groups)
    const user = userEvent.setup()
    renderFaq()
    const button = await screen.findByRole('button', { name: /How do I order/ })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    button.focus()
    await user.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Use WhatsApp.')).toBeVisible()
    await user.keyboard(' ')
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('filters by question and answer text and shows the empty-search state', async () => {
    api.faqs.mockResolvedValue(groups)
    renderFaq()
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: 'refrigerated' } })
    await waitFor(() => expect(screen.queryByText('How do I order?')).toBeNull())
    expect(screen.getByText('Do you sell insulin?')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Ordering' })).toBeNull()

    fireEvent.change(search, { target: { value: 'zzzz' } })
    expect(await screen.findByText(i18n.t('content:faq.noResultsTitle', { lng: 'en' }))).toBeInTheDocument()
  })

  it('adds FAQPage JSON-LD for every question', async () => {
    api.faqs.mockResolvedValue(groups)
    renderFaq()
    await screen.findByRole('searchbox')
    await waitFor(() => expect(document.head.querySelector('script[type="application/ld+json"]')).not.toBeNull())
    const script = document.head.querySelector('script[type="application/ld+json"]')
    const data = JSON.parse(script?.textContent ?? '{}') as { '@type': string; mainEntity: unknown[] }
    expect(data['@type']).toBe('FAQPage')
    expect(data.mainEntity).toHaveLength(3)
  })

  it('shows the empty state when there are no questions', async () => {
    api.faqs.mockResolvedValue([])
    renderFaq()
    expect(await screen.findByText(i18n.t('content:faq.emptyTitle', { lng: 'en' }))).toBeInTheDocument()
  })
})

describe('Arabic-insensitive search', () => {
  it('folds hamza, taa marbuta, yaa and diacritics', () => {
    expect(normalizeSearch('\u0623\u062F\u0648\u064A\u0629')).toBe(normalizeSearch('\u0627\u062F\u0648\u064A\u0647'))
    expect(matchesQuery('\u0625\u0633\u062A\u0634\u0627\u0631\u0629 \u0637\u0628\u064A\u0629', '\u0627\u0633\u062A\u0634\u0627\u0631\u0647')).toBe(true)
    expect(matchesQuery('\u0645\u064E\u0631\u0652\u062D\u064E\u0628\u0627', '\u0645\u0631\u062D\u0628\u0627')).toBe(true)
    expect(matchesQuery('\u0627\u0644\u062F\u0648\u0627\u0621', '\u062A\u0648\u0635\u064A\u0644')).toBe(false)
  })

  it('ignores the definite article and proclitics on both sides', () => {
    // "al-roshetta" finds "hal ahtaj ila roshetta?"
    expect(matchesQuery('\u0647\u0644 \u0623\u062D\u062A\u0627\u062C \u0625\u0644\u0649 \u0631\u0648\u0634\u062A\u0629\u061F', '\u0627\u0644\u0631\u0648\u0634\u062A\u0629')).toBe(true)
    // "wal-tawseel" finds "al-tawseel"
    expect(matchesQuery('\u0627\u0644\u062A\u0648\u0635\u064A\u0644', '\u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644')).toBe(true)
    // "lil-tawseel" and "bil-tawseel" too
    expect(matchesQuery('\u0627\u0644\u062A\u0648\u0635\u064A\u0644', '\u0644\u0644\u062A\u0648\u0635\u064A\u0644')).toBe(true)
    expect(matchesQuery('\u0627\u0644\u062A\u0648\u0635\u064A\u0644', '\u0628\u0627\u0644\u062A\u0648\u0635\u064A\u0644')).toBe(true)
    // every term must still match
    expect(matchesQuery('\u0627\u0644\u062A\u0648\u0635\u064A\u0644', '\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0627\u0644\u062F\u0641\u0639')).toBe(false)
  })

  it('does not strip a prefix that would leave fewer than two letters, and leaves English alone', () => {
    // "ala" (a word of 3 letters starting with the article) stays whole
    expect(matchesQuery('\u0627\u0644\u064A', '\u0627\u0644\u064A')).toBe(true)
    expect(matchesQuery('Delivery time', 'deliv')).toBe(true)
    expect(matchesQuery('Delivery time', 'alive')).toBe(false)
  })
})
