import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useContext } from 'react'
import { BrandingContext, FontContext } from '../context'
import { FontProvider } from './FontProvider'

const Probe = () => <p data-testid="font">{useContext(FontContext)?.activeFont}</p>

const renderFont = () =>
  render(
    <BrandingContext.Provider value={{ brandName: 'X', settings: null, refreshSettings: async () => {} }}>
      <FontProvider>
        <Probe />
      </FontProvider>
    </BrandingContext.Provider>,
  )

describe('FontProvider', () => {
  it.each(['poppins', 'ibm-plex', 'garbage'])('drops a stored retired font id (%s) and cleans the storage', (stored) => {
    localStorage.setItem('activeFont', stored)
    renderFont()
    expect(screen.getByTestId('font')).toHaveTextContent('cairo')
    expect(localStorage.getItem('activeFont')).toBe('cairo')
  })

  it('keeps a stored font that still exists', () => {
    localStorage.setItem('activeFont', 'tajawal')
    renderFont()
    expect(screen.getByTestId('font')).toHaveTextContent('tajawal')
  })

  it('lets a font arriving from the settings API override the stored choice at runtime', () => {
    localStorage.setItem('activeFont', 'inter')
    const tree = (fontFamily?: string) => (
      <BrandingContext.Provider value={{ brandName: 'X', settings: fontFamily ? { fontFamily } : null, refreshSettings: async () => {} }}>
        <FontProvider>
          <Probe />
        </FontProvider>
      </BrandingContext.Provider>
    )
    const { rerender } = render(tree())
    expect(screen.getByTestId('font')).toHaveTextContent('inter')
    rerender(tree('tajawal'))
    expect(screen.getByTestId('font')).toHaveTextContent('tajawal')
    expect(document.documentElement.style.getPropertyValue('--font-primary-family')).toContain('Tajawal')
  })
})
