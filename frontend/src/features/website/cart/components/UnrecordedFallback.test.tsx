import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import i18n from '../../../../lib/i18n'
import { renderWithProviders } from '../../../../test/renderWithProviders'
import { UnrecordedFallback } from './UnrecordedFallback'

describe('UnrecordedFallback', () => {
  const props = { onRetry: vi.fn(), onSendAnyway: vi.fn(), retrying: false }

  it('explains that the order was not recorded and offers retry and send-anyway, with no missing-phone line by default', () => {
    renderWithProviders(<UnrecordedFallback {...props} missingPhone={false} />, { language: 'en' })
    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('cart:unrecorded.title'))
    expect(screen.queryByText(i18n.t('cart:unrecorded.noPhone'))).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('cart:unrecorded.sendAnyway') }))
    expect(props.onSendAnyway).toHaveBeenCalledTimes(1)
  })

  it('shows the missing-phone line (ar and en) when send-anyway had no WhatsApp number, and keeps retry usable', () => {
    for (const language of ['ar', 'en'] as const) {
      const { unmount } = renderWithProviders(<UnrecordedFallback {...props} missingPhone />, { language })
      expect(screen.getByText(i18n.getFixedT(language, 'cart')('unrecorded.noPhone'))).toBeInTheDocument()
      expect(screen.getByRole('button', { name: i18n.getFixedT(language, 'cart')('unrecorded.retry') })).toBeEnabled()
      unmount()
    }
  })

  it('disables retry while a retry is running', () => {
    renderWithProviders(<UnrecordedFallback {...props} retrying missingPhone={false} />, { language: 'en' })
    expect(screen.getByRole('button', { name: i18n.t('cart:unrecorded.retry') })).toBeDisabled()
  })
})
