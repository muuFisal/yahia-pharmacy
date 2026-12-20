import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useLanguage } from '@/hooks/useLanguage'
import { LANGUAGE_STORAGE_KEY } from '@/lib/i18n'
import { LanguageProvider } from './LanguageProvider'

const Probe = () => {
  const { language, setLanguage } = useLanguage()
  return <button onClick={() => void setLanguage(language === 'ar' ? 'en' : 'ar')}>{language}</button>
}

describe('LanguageProvider', () => {
  it('does not write the implicit default to storage on a first visit', () => {
    render(<LanguageProvider><Probe /></LanguageProvider>)
    expect(screen.getByRole('button')).toHaveTextContent('ar')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull()
  })

  it('persists a real choice and lets the i18n listener set <html dir/lang>', async () => {
    render(<LanguageProvider><Probe /></LanguageProvider>)
    await act(async () => {
      screen.getByRole('button').click()
    })
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('overwrites an unsupported stored value with the language in use', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr')
    render(<LanguageProvider><Probe /></LanguageProvider>)
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ar')
  })
})
