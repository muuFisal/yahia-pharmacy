import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useTheme } from '@/hooks/useTheme'
import { ThemeProvider } from './ThemeProvider'

function Toggle() {
  const { theme, toggleTheme } = useTheme()
  return <button onClick={toggleTheme}>{theme}</button>
}

const themeClasses = (): string[] =>
  Array.from(document.documentElement.classList).filter((c) => c === 'light' || c === 'dark')

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    // As served: index.html ships <html class="light">.
    document.documentElement.className = 'light'
  })
  afterEach(() => {
    vi.restoreAllMocks()
    document.documentElement.className = ''
  })

  it('keeps_exactly_one_theme_class_on_html_when_toggling_both_ways', async () => {
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(themeClasses()).toEqual(['light'])
    await act(async () => fireEvent.click(screen.getByRole('button')))
    expect(themeClasses()).toEqual(['dark'])
    await act(async () => fireEvent.click(screen.getByRole('button')))
    expect(themeClasses()).toEqual(['light'])
  })

  it('starts_dark_from_storage_with_only_the_dark_class', () => {
    localStorage.setItem('theme', 'dark')
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(themeClasses()).toEqual(['dark'])
  })

  it('ignores_an_unknown_stored_value', () => {
    localStorage.setItem('theme', 'sepia')
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(screen.getByRole('button')).toHaveTextContent('light')
  })

  it('works_with_storage_blocked', async () => {
    const blocked = (): never => {
      throw new DOMException('blocked', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    await act(async () => fireEvent.click(screen.getByRole('button')))
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    expect(themeClasses()).toEqual(['dark'])
  })
})
