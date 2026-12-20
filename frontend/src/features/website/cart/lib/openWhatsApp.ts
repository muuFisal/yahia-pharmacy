import { assignLocation } from './browserNavigation'

/**
 * Opens a blank tab. Call it synchronously inside the click handler, BEFORE any await: iOS Safari only allows
 * `window.open` from the user gesture itself and blocks it once an async request has run in between.
 * Returns null when the browser refuses (the caller then falls back to the same tab).
 */
export function prepareWindow(): Window | null {
  try {
    const win = window.open('about:blank', '_blank')
    if (!win) return null
    try {
      win.opener = null
    } catch {
      // Cross-origin hardening is best effort.
    }
    return win
  } catch {
    return null
  }
}

/** Closes a pre-opened blank window (a failed or rejected order must not leave an empty tab behind). */
export function closeWindow(win: Window | null): void {
  try {
    if (win && !win.closed) win.close()
  } catch {
    // Already gone.
  }
}

/** Sends the pre-opened window to WhatsApp; without one (or if it was closed or refuses) the current tab goes there. */
export function navigateWhatsApp(win: Window | null, url: string): void {
  if (win && !win.closed) {
    try {
      win.location.href = url
      return
    } catch {
      closeWindow(win)
    }
  }
  assignLocation(url)
}

/** Opens WhatsApp from a click that has no pending request (the "send anyway" and "open again" buttons). */
export function openWhatsAppNow(url: string): void {
  navigateWhatsApp(prepareWindow(), url)
}
