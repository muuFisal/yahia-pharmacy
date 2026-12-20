import { safeExternalUrl } from './safeUrl'

const WHATSAPP_HOSTS = new Set([
  'wa.me',
  'chat.whatsapp.com',
  'whatsapp.com',
  'www.whatsapp.com',
  'api.whatsapp.com',
])
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i
const HOST_PREFIX_RE = /^(?:www\.)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)(?:[/?#]|$)/i

function looksLikeUrl(value: string): boolean {
  return SCHEME_RE.test(value) || value.startsWith('//') || HOST_PREFIX_RE.test(value)
}

/** Parses a URL-like value (https:// is assumed when scheme-less) or returns null. */
function parseUrlLike(value: string): URL | null {
  const candidate = SCHEME_RE.test(value) || value.startsWith('//') ? value : `https://${value}`
  const safe = safeExternalUrl(candidate)
  if (!safe) return null
  try {
    return new URL(safe)
  } catch {
    return null
  }
}

/** Digits only, international format, no '+'. Returns null when not a plausible phone. */
export function normalizeWhatsAppPhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  // Egypt (the market): only mobiles have WhatsApp. A local number must be 01[0125]XXXXXXXX; a landline
  // (02…, 03…) or a malformed 01… would build a broken wa.me link, so it is no phone at all. Same for +20.
  if (digits.startsWith('0')) {
    if (!/^01[0125]\d{8}$/.test(digits)) return null
    digits = `20${digits.slice(1)}`
  }
  if (digits.startsWith('20') && !/^201[0125]\d{8}$/.test(digits)) return null
  return digits.length >= 10 && digits.length <= 15 ? digits : null
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const base = `https://wa.me/${phone}`
  return text ? `${base}?text=${encodeURIComponent(text)}` : base
}

/**
 * Extracts a phone from a plain phone string or a WhatsApp click-to-chat URL.
 * Only `wa.me/<digits>` and `api.whatsapp.com/send?phone=` (or `whatsapp.com/send`) yield a phone;
 * channels, group invites and other hosts yield null (digits in them are NOT a phone).
 */
export function extractWhatsAppPhone(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (!looksLikeUrl(trimmed)) {
    // Plain phone text only: letters/slashes mean it is not a phone, so never digit-scrape it.
    return /^[\d\s+().-]+$/.test(trimmed) ? normalizeWhatsAppPhone(trimmed) : null
  }

  const url = parseUrlLike(trimmed)
  if (!url || !WHATSAPP_HOSTS.has(url.hostname.toLowerCase())) return null
  const host = url.hostname.toLowerCase()
  if (host === 'wa.me') {
    const segment = url.pathname.split('/').filter(Boolean)[0]
    if (!segment) return null
    let decoded: string
    try {
      decoded = decodeURIComponent(segment)
    } catch {
      return null
    }
    return /^\+?\d+$/.test(decoded) ? normalizeWhatsAppPhone(decoded) : null
  }
  if (host === 'api.whatsapp.com' || host === 'whatsapp.com' || host === 'www.whatsapp.com') {
    if (url.pathname.replace(/\/+$/, '') === '/send') return normalizeWhatsAppPhone(url.searchParams.get('phone'))
  }
  return null
}

/** Social-link field: a https WhatsApp URL is kept, a plain phone becomes a wa.me link, anything else is null. */
export function toWhatsAppHref(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (looksLikeUrl(trimmed)) {
    const url = parseUrlLike(trimmed)
    if (!url || url.protocol !== 'https:' || !WHATSAPP_HOSTS.has(url.hostname.toLowerCase())) return null
    // A click-to-chat link must carry a usable phone (same rule as extractWhatsAppPhone): `wa.me/%` or a landline
    // is refused instead of rendering a dead link. Other WhatsApp links (channels, group invites) are kept.
    const host = url.hostname.toLowerCase()
    const isClickToChat = host === 'wa.me' || url.pathname.replace(/\/+$/, '') === '/send'
    return isClickToChat && extractWhatsAppPhone(url.href) === null ? null : url.href
  }
  const phone = extractWhatsAppPhone(trimmed)
  return phone ? buildWhatsAppUrl(phone) : null
}
