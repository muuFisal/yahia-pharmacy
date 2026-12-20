import { afterEach, describe, expect, it } from 'vitest'
import { applyDocumentBranding } from './applyBranding'

const style = () => document.documentElement.style

describe('applyDocumentBranding on-colours', () => {
  afterEach(() => document.documentElement.removeAttribute('style'))

  // Same fixtures as the server head (SpaHeadTest::test_head_derives_the_on_primary_colours_per_theme_by_wcag_contrast).
  const colors = { light: { primary: '#C8262E', primaryContainer: '#FFFFFF' }, dark: { primary: '#F0525B', primaryContainer: '#475569' } }

  it('derives on-primary and on-primary-container from the light brand colours', () => {
    applyDocumentBranding({ colors }, 'light')
    expect(style().getPropertyValue('--color-on-primary')).toBe('#FFFFFF')
    expect(style().getPropertyValue('--color-on-primary-container')).toBe('#020617')
  })

  it('derives them again for the dark brand colours', () => {
    applyDocumentBranding({ colors }, 'dark')
    expect(style().getPropertyValue('--color-on-primary')).toBe('#020617')
    expect(style().getPropertyValue('--color-on-primary-container')).toBe('#FFFFFF')
  })

  it('falls back to the bundle tokens when the brand sets no (valid) primary', () => {
    applyDocumentBranding({ colors }, 'dark')
    applyDocumentBranding({ colors: { light: { primary: 'red' } } }, 'light')
    expect(style().getPropertyValue('--color-on-primary')).toBe('')
    expect(style().getPropertyValue('--color-on-primary-container')).toBe('')
  })
  it('derives on-error and on-secondary(-container) the same way (same fixtures as the server head test)', () => {
    const more = {
      light: { primary: '#C8262E', error: '#FFB3B3', secondary: '#173E73', secondaryContainer: '#BFD7F5' },
      dark: { primary: '#F0525B', error: '#F87171', secondary: '#6EA1D8', secondaryContainer: '#294F7D' },
    }
    applyDocumentBranding({ colors: more }, 'light')
    expect(style().getPropertyValue('--color-on-error')).toBe('#020617')
    expect(style().getPropertyValue('--color-on-secondary')).toBe('#FFFFFF')
    expect(style().getPropertyValue('--color-on-secondary-container')).toBe('#020617')
    applyDocumentBranding({ colors: more }, 'dark')
    expect(style().getPropertyValue('--color-on-error')).toBe('#020617')
    expect(style().getPropertyValue('--color-on-secondary')).toBe('#020617')
    expect(style().getPropertyValue('--color-on-secondary-container')).toBe('#FFFFFF')
    applyDocumentBranding({ colors: {} }, 'light')
    expect(style().getPropertyValue('--color-on-error')).toBe('')
  })
})
