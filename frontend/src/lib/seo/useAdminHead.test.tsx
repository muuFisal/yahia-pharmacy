import { describe, expect, it } from 'vitest'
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
})
