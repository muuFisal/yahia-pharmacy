/** Returns the parsed, normalised URL (`URL.href`) only when it is an absolute http(s) URL; otherwise null. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    // The parser's own serialisation, never the raw input: what is checked is exactly what is rendered.
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null
  } catch {
    return null
  }
}

/** Settings links (social, map, menus) are https only: anything else, `http:` included, is null. */
export function safeHttpsUrl(url: string | null | undefined): string | null {
  const safe = safeExternalUrl(url)
  return safe && new URL(safe).protocol === 'https:' ? safe : null
}
