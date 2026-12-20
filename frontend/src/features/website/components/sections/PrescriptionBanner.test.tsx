import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import { PrescriptionBanner } from './PrescriptionBanner'

const settings = {
  home: { prescriptionBanner: { visible: true, pill: 'Fast reply', title: 'Send it', subtitle: 'We answer', checks: ['A'], ctaLabel: 'Go' } },
}

describe('PrescriptionBanner contrast safety', () => {
  it('keeps both decorative blobs off their corners in RTL too (logical translate), so they never slide under the text', () => {
    const { container } = renderWithProviders(<PrescriptionBanner />, { settings })
    const glow = container.querySelector('.bg-on-primary-faint.rounded-full.blur-2xl')
    const shade = container.querySelector('.bg-black\\/10.rounded-full')
    expect(glow).toHaveClass('translate-x-1/2', 'rtl:-translate-x-1/2')
    expect(shade).toHaveClass('-translate-x-1/2', 'rtl:translate-x-1/2')
  })

  it('draws the small pill label directly on the solid surface (no tint that could stack under it)', () => {
    renderWithProviders(<PrescriptionBanner />, { settings })
    const pill = screen.getByText('Fast reply').parentElement as HTMLElement
    expect(pill.className).not.toMatch(/(?:^|\s)bg-/)
    expect(pill).toHaveClass('text-on-primary', 'border-on-primary-line')
  })
})
