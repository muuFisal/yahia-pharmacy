import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const root = process.cwd()
const script = readFileSync(join(root, 'public/theme-init.js'), 'utf8')
const run = (): void => {
  // The file is a self-contained classic script: run it exactly as the browser would.
  new Function(script)()
}

describe('pre-paint theme script (public/theme-init.js)', () => {
  afterEach(() => {
    document.documentElement.className = ''
  })

  it('applies a stored dark theme before the app boots', () => {
    document.documentElement.className = 'light'
    localStorage.setItem('theme', 'dark')
    run()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('leaves the light default alone for light / unset / unknown values', () => {
    for (const value of [null, 'light', 'blue']) {
      document.documentElement.className = 'light'
      if (value === null) localStorage.removeItem('theme')
      else localStorage.setItem('theme', value)
      run()
      expect(document.documentElement.className).toBe('light')
    }
  })

  it('is loaded from index.html as an external, render-blocking head script before any module (CSP: script-src self)', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8')
    const head = html.slice(0, html.indexOf('</head>'))
    expect(head).toMatch(/<script src="\/theme-init\.js"><\/script>/)
    expect(head).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/) // no inline script in the head
    expect(html.indexOf('/theme-init.js')).toBeLessThan(html.indexOf('type="module"'))
  })
})
