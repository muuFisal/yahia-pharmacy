import { normalizeDigits } from '@/lib/digits'

/** Same rule as the backend `EgyptianPhone` / `SettingDefinitions::MOBILE_REGEX`. */
const EGYPT_MOBILE = /^(\+20|0020|0)?1[0125]\d{8}$/

/** ASCII digits, no spaces or dashes: exactly what the API receives and what the regex is checked against. */
export const normalizePhone = (raw: string): string => normalizeDigits(raw).replace(/[\s-]+/g, '')

export const isEgyptianMobile = (raw: string): boolean => EGYPT_MOBILE.test(normalizePhone(raw))
