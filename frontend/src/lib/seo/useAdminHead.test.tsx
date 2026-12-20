import { describe, expect, it } from 'vitest'
import { act } from '@testing-library/react'
import type { ReactElement } from 'react'
import { renderWithProviders } from '../../test/renderWithProviders'
import i18n from '../i18n'
import { useAdminHead } from './useAdminHead'

const Probe = (): ReactElement | null => {
  useAdminHead()
  return null
}

describe('useAdminHead', () => {
  it('sets the dashboard title with the brand and noindex, and removes robots on unmount', () => {
    const { unmount } = renderWithProviders(<Probe />, { language: 'en' })
    expect(document.title).toBe(`${i18n.t('dashboard:title', { lng: 'en' })} | Test Pharmacy`)
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    unmount()
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull()
  })

  it('follows a language switch through the title alone (no separate language dependency)', async () => {
    renderWithProviders(<Probe />, { language: 'en' })
    await act(async () => {
      await i18n.changeLanguage('ar')
    })
    expect(document.title).toBe(`${i18n.t('dashboard:title', { lng: 'ar' })} | Test Pharmacy`)
  })
})
