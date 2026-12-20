/** Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits become plain ASCII digits. Everything else is untouched. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
}
