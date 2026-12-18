import { describe, expect, it } from 'vitest'
import { buildSnippet, plainText } from './seoPreview'

describe('seoPreview', () => {
  it('derives the description from the sanitized HTML (no script/style text, no refused link markup)', () => {
    const html = '<p>Hello <a href="javascript:alert(1)">world</a></p><script>alert(1)</script><style>p{}</style>'
    expect(plainText(html)).toBe('Hello world')
    const snippet = buildSnippet({
      title: 'T', metaTitle: '', metaDescription: '', contentHtml: html, titleTemplate: undefined, origin: 'https://x.test', path: '/p',
    })
    expect(snippet.description).toBe('Hello world')
  })

  it('prefers the explicit meta description', () => {
    const snippet = buildSnippet({
      title: 'T', metaTitle: '', metaDescription: ' Custom ', contentHtml: '<p>body</p>', titleTemplate: '%s | Brand', origin: 'https://x.test', path: '/p',
    })
    expect(snippet).toMatchObject({ title: 'T | Brand', description: 'Custom' })
  })
})
