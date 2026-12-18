import createDOMPurify from 'dompurify'

/**
 * Client-side mirror of the backend `App\Support\HtmlSanitizer` allowlist. CMS HTML is already
 * sanitized on save; this is the second line of defence at render time (and for pasted HTML).
 */
const ALLOWED_TAGS = [
  'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u',
  'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'hr',
]
const ALLOWED_ATTR = ['href', 'src', 'alt', 'target', 'rel']

// eslint-disable-next-line no-control-regex
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f-\u009f\\]/

const siteOrigin = (): string => (typeof window !== 'undefined' ? window.location.origin : '')

/** `/path` only: a protocol-relative `//host` or `/\host` is a foreign URL in disguise. */
const isSiteRelative = (value: string): boolean => value.startsWith('/') && !value.startsWith('//')

/** `#fragment` jump links to an id on the same page. */
const FRAGMENT_HREF = /^#[A-Za-z0-9_-]{1,100}$/

/** a[href]: https, mailto, tel, a site-relative path or an in-page `#fragment`. */
export function isSafeHref(raw: string): boolean {
  const value = raw.trim()
  if (value === '' || CONTROL_OR_BACKSLASH.test(value)) return false
  if (value.startsWith('/')) return isSiteRelative(value)
  if (value.startsWith('#')) return FRAGMENT_HREF.test(value)
  return /^(https:|mailto:|tel:)/i.test(value)
}

/**
 * True when the pathname, decoded up to 3 times (so `%252e%252e` cannot hide a dot segment),
 * holds a backslash, a control character or a `.`/`..` segment at any decoding depth.
 */
function hasUnsafePathSegment(pathname: string): boolean {
  let current = pathname
  for (let depth = 0; depth <= 3; depth += 1) {
    if (CONTROL_OR_BACKSLASH.test(current)) return true
    if (current.split('/').some((segment) => segment === '.' || segment === '..')) return true
    let decoded: string
    try {
      decoded = decodeURIComponent(current)
    } catch {
      return true
    }
    if (decoded === current) return false
    current = decoded
  }
  return true
}

/**
 * img[src]: an image under /storage/ on this site's own origin. The URL is resolved first, then
 * its path is decoded (up to 3 times) and rejected when any layer hides a backslash, a control
 * character or a dot segment, so an encoded traversal cannot escape the /storage/ prefix.
 */
export function isSafeSrc(raw: string): boolean {
  const value = raw.trim()
  if (value === '' || CONTROL_OR_BACKSLASH.test(value) || value.startsWith('//')) return false
  const origin = siteOrigin()
  if (origin === '') return false
  try {
    const url = new URL(value, origin)
    return url.origin === origin && url.pathname.startsWith('/storage/') && !hasUnsafePathSegment(url.pathname)
  } catch {
    return false
  }
}

const isExternal = (href: string): boolean => {
  if (!/^https?:\/\//i.test(href)) return false
  const origin = siteOrigin()
  return !(origin !== '' && (href === origin || href.startsWith(`${origin}/`)))
}

// A dedicated instance: the hooks below must not leak into any other DOMPurify user.
const purifier = createDOMPurify(window)

purifier.addHook('uponSanitizeAttribute', (_node, data) => {
  if (data.attrName === 'href' && !isSafeHref(data.attrValue)) data.keepAttr = false
  if (data.attrName === 'src' && !isSafeSrc(data.attrValue)) data.keepAttr = false
})

purifier.addHook('afterSanitizeAttributes', (node) => {
  // A link whose href was refused is unwrapped: its text stays, the tag goes.
  if (node.nodeName === 'A' && !node.hasAttribute('href')) {
    node.replaceWith(...Array.from(node.childNodes))
    return
  }
  if (node.nodeName === 'A') {
    node.removeAttribute('target')
    node.removeAttribute('rel')
    const href = node.getAttribute('href')
    if (href && isExternal(href)) {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }
  }
  // An image whose src was rejected is dropped entirely instead of left as a broken tag.
  if (node.nodeName === 'IMG' && !node.getAttribute('src')) node.parentNode?.removeChild(node)
})

export function sanitizeHtml(html: string): string {
  return purifier.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
}

export default sanitizeHtml
