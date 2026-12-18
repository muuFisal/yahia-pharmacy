/**
 * JSON-LD text that is safe inside a <script> element: `<`, `>` and `&` are written as
 * unicode escapes so a value such as `</script>` can never close the tag (same intent as the
 * backend's JSON_HEX_* flags).
 */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
}

interface FaqEntry {
  question: string
  answer: string
}

/** FAQPage structured data, or null when there is nothing to describe. */
export function buildFaqJsonLd(entries: FaqEntry[]): object | null {
  if (entries.length === 0) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  }
}
