import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import { DEVELOPER } from '../../config/developer'
import DeveloperCredit from './DeveloperCredit'

describe('DeveloperCredit', () => {
  it.each([
    ['ar', 'محمد فيصل', 'تصميم وتطوير'],
    ['en', 'Mohamed Fisal', 'Designed & built by'],
  ] as const)('%s: names the developer and opens the site safely in a new tab', (language, name, label) => {
    renderWithProviders(<DeveloperCredit />, { language, settings: null })
    const link = screen.getByRole('link', { name: new RegExp(name) })
    expect(link).toHaveTextContent(label)
    expect(link).toHaveAttribute('href', DEVELOPER.url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
