/**
 * Fills a settings message template. Only the placeholders passed in `values` (the template's own allow-list,
 * e.g. `{brand}` and `{number}` for the order greeting) are substituted; any other `{...}` stays literal text.
 * Replacement values are inserted as-is (never re-scanned), so a value containing `{brand}` is not expanded.
 */
export function fillTemplate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z_]+)\}/g, (token, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? values[name] : token,
  )
}
