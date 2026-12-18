/**
 * Search-friendly form of a string: case, accents and Arabic spelling variants are folded so
 * a query written with a different hamza / taa marbuta / yaa spelling still matches.
 * (Arabic letters are written as code points: the source files carry no Arabic literals.)
 */
const ARABIC_MARKS = /\u0640|[\u064B-\u065F]|\u0670/g // tatweel, harakat, hamza marks, dagger alef
const ALEF_VARIANTS = /[\u0622\u0623\u0625\u0671]/g
const YEH_VARIANTS = /[\u0649\u0626]/g

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(ARABIC_MARKS, '')
    .replace(ALEF_VARIANTS, '\u0627')
    .replace(/\u0629/g, '\u0647') // taa marbuta -> haa
    .replace(YEH_VARIANTS, '\u064A')
    .replace(/\u0624/g, '\u0648') // waw with hamza -> waw
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Proclitic + definite article prefixes (wal, bal, fal, kal, al, lil), longest first; written as code points. */
const ARABIC_PREFIXES = [
  '\u0648\u0627\u0644',
  '\u0628\u0627\u0644',
  '\u0641\u0627\u0644',
  '\u0643\u0627\u0644',
  '\u0627\u0644',
  '\u0644\u0644',
]

/** Drops one leading article/proclitic of a normalized token, only when at least two letters remain. */
function stripPrefix(token: string): string {
  for (const prefix of ARABIC_PREFIXES) {
    if (token.startsWith(prefix) && token.length - prefix.length >= 2) return token.slice(prefix.length)
  }
  return token
}

function searchTokens(value: string): string[] {
  return normalizeSearch(value).split(' ').filter(Boolean).map(stripPrefix)
}

/** Every whitespace-separated term of the query must appear in the haystack (articles/proclitics ignored on both sides). */
export function matchesQuery(haystack: string, query: string): boolean {
  const terms = searchTokens(query)
  if (terms.length === 0) return true
  const normalized = searchTokens(haystack).join(' ')
  return terms.every((term) => normalized.includes(term))
}
