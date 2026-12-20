import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignLocation } from './browserNavigation'
import { closeWindow, navigateWhatsApp, prepareWindow } from './openWhatsApp'

vi.mock('./browserNavigation', () => ({ assignLocation: vi.fn() }))

const URL_ = 'https://wa.me/201012345678?text=hi'

const fakeWindow = (over: Partial<Window> = {}): Window =>
  ({ closed: false, close: vi.fn(), location: { href: '' }, ...over }) as unknown as Window

afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(assignLocation).mockClear()
})

describe('prepareWindow', () => {
  it('opens a blank tab synchronously', () => {
    const win = fakeWindow()
    const open = vi.spyOn(window, 'open').mockReturnValue(win)
    expect(prepareWindow()).toBe(win)
    expect(open).toHaveBeenCalledWith('about:blank', '_blank')
  })

  it('returns null when the browser blocks the popup or throws', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(prepareWindow()).toBeNull()
    vi.spyOn(window, 'open').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(prepareWindow()).toBeNull()
  })
})

describe('navigateWhatsApp', () => {
  it('sends the pre-opened window to WhatsApp and leaves the current tab alone', () => {
    const win = fakeWindow()
    navigateWhatsApp(win, URL_)
    expect(win.location.href).toBe(URL_)
    expect(assignLocation).not.toHaveBeenCalled()
  })

  it('falls back to the same tab when there is no pre-opened window', () => {
    navigateWhatsApp(null, URL_)
    expect(assignLocation).toHaveBeenCalledWith(URL_)
  })

  it('falls back to the same tab when the window was closed by the visitor', () => {
    navigateWhatsApp(fakeWindow({ closed: true }), URL_)
    expect(assignLocation).toHaveBeenCalledWith(URL_)
  })

  it('closes the blank window and uses the same tab when the window refuses navigation', () => {
    const close = vi.fn()
    const win = { closed: false, close } as unknown as Window
    Object.defineProperty(win, 'location', {
      get: () => ({
        set href(_value: string) {
          throw new Error('denied')
        },
      }),
    })
    navigateWhatsApp(win, URL_)
    expect(close).toHaveBeenCalled()
    expect(assignLocation).toHaveBeenCalledWith(URL_)
  })
})

describe('closeWindow', () => {
  it('closes an open window and ignores null or already closed ones', () => {
    const win = fakeWindow()
    closeWindow(win)
    expect(win.close).toHaveBeenCalled()
    expect(() => closeWindow(null)).not.toThrow()
    const closed = fakeWindow({ closed: true })
    closeWindow(closed)
    expect(closed.close).not.toHaveBeenCalled()
  })
})
