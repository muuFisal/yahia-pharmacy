import { afterEach, describe, expect, it, vi } from 'vitest'

const bootWith = async (stored: string | null) => {
  vi.resetModules()
  localStorage.clear()
  if (stored !== null) localStorage.setItem('language', stored)
  const mod = await import('./i18n')
  return mod.default
}

afterEach(() => {
  vi.resetModules()
})

describe('i18n bootstrap language normalisation', () => {
  it.each(['fr', 'en-US', 'AR', '', 'undefined'])('falls back to ar for stored %j', async (stored) => {
    const i18n = await bootWith(stored)
    expect(i18n.language).toBe('ar')
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('keeps a valid stored en', async () => {
    const i18n = await bootWith('en')
    expect(i18n.language).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('defaults to ar when nothing is stored', async () => {
    const i18n = await bootWith(null)
    expect(i18n.language).toBe('ar')
  })
})
