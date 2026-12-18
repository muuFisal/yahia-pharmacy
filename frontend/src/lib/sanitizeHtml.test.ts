import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from './sanitizeHtml'

const dom = (html: string): HTMLElement => {
  const root = document.createElement('div')
  root.innerHTML = sanitizeHtml(html)
  return root
}

describe('sanitizeHtml', () => {
  it('keeps the allowlisted formatting', () => {
    const out = sanitizeHtml('<h2>T</h2><p>a <strong>b</strong> <em>c</em><br></p><ul><li>x</li></ul><blockquote>q</blockquote><hr>')
    expect(out).toBe('<h2>T</h2><p>a <strong>b</strong> <em>c</em><br></p><ul><li>x</li></ul><blockquote>q</blockquote><hr>')
  })

  it.each([
    ['<img src=x onerror=alert(1)>', 'onerror'],
    ['<svg onload=alert(1)></svg>', 'svg'],
    ['<iframe src="https://evil.test"></iframe>', 'iframe'],
    ['<script>alert(1)</script>', 'script'],
    ['<p style="color:red" onclick="x()">t</p>', 'style'],
    ['<p data-x="1" class="a">t</p>', 'data-x'],
  ])('strips %s', (input, needle) => {
    const out = sanitizeHtml(input)
    expect(out).not.toContain(needle)
    expect(out).not.toContain('alert')
  })

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://plain.test',
    '//evil.test/x',
    '/\\evil.test',
    '/ok\\bad',
  ])('drops the href %s', (href) => {
    const root = dom(`<a href="${href}">x</a>`)
    expect(root.querySelector('a')).toBeNull()
    expect(root.textContent).toBe('x')
  })

  it('unwraps a link whose href was refused and keeps its text', () => {
    const root = dom('<p>see <a href="javascript:alert(1)">this <b>one</b></a> now</p>')
    expect(root.querySelector('a')).toBeNull()
    expect(root.querySelector('p')?.textContent).toBe('see this one now')
    expect(root.querySelector('b')).not.toBeNull()
  })

  it('allows #fragment hrefs only when well formed', () => {
    expect(dom('<a href="#section-1">x</a>').querySelector('a')).toHaveAttribute('href', '#section-1')
    expect(dom('<a href="#a b!">x</a>').querySelector('a')).toBeNull()
    expect(dom('<a href="#">x</a>').querySelector('a')).toBeNull()
  })

  it('keeps https, mailto, tel and site-relative links', () => {
    for (const href of ['https://ok.test/a', 'mailto:a@b.test', 'tel:+20100', '/about', '/pages/x?y=1']) {
      expect(dom(`<a href="${href}">x</a>`).querySelector('a')?.getAttribute('href')).toBe(href)
    }
  })

  it('marks external links noopener and leaves site links alone', () => {
    const external = dom('<a href="https://ok.test" target="_self" rel="x">x</a>').querySelector('a')
    expect(external).toHaveAttribute('target', '_blank')
    expect(external).toHaveAttribute('rel', 'noopener noreferrer')
    const internal = dom('<a href="/faq" target="_blank">x</a>').querySelector('a')
    expect(internal?.hasAttribute('target')).toBe(false)
  })

  it('keeps only /storage/ images and same-origin absolute images', () => {
    expect(dom('<img src="/storage/a.png" alt="a">').querySelector('img')).toHaveAttribute('src', '/storage/a.png')
    expect(dom('<img src="/storage/pages/a.png">').querySelector('img')).not.toBeNull()
    expect(dom(`<img src="${window.location.origin}/storage/a.png">`).querySelector('img')).not.toBeNull()
    for (const src of [
      'https://cdn.test/a.png',
      '/api/x.png',
      '/storage/../api/x.png',
      '/storage/%2e%2e/api/x',
      '/storage/.%2E/api/x',
      '/storage/%2E%2e/%2e%2e/admin',
      '/storage/%2e%2e%2fapi',
      '/storage/..%5capi',
      '/storage/%252e%252e/api',
      '/storage/%25252e%25252e/api',
      `${window.location.origin}/api/x`,
      '//cdn.test/a.png',
      'http://cdn.test/a.png',
      'data:image/png;base64,AAAA',
    ]) {
      expect(dom(`<img src="${src}" alt="x">`).innerHTML).toBe('')
    }
  })

  it('unwraps disallowed tags but keeps their text', () => {
    expect(sanitizeHtml('<div><span>hi</span></div>')).toBe('hi')
  })
})
