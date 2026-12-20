export const SLUG_MAX_LENGTH = 120;

/**
 * Lowercase ASCII slug: accents folded, spaces/underscores become dashes, other characters are stripped,
 * dashes collapsed and trimmed, capped at 120. Arabic-only text yields an empty suggestion.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '');
}
