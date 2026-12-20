/**
 * WCAG 2.x contrast helpers. Mirrors `App\Support\ColorContrast` (backend) exactly: the server-inlined first-paint
 * colours and the runtime `applyColors` must pick the same on-colour for the same brand colour.
 */
import { ON_COLOR_CANDIDATES } from './tokens';

const ON_LIGHT = ON_COLOR_CANDIDATES.light;
const ON_DARK = ON_COLOR_CANDIDATES.dark;

const HEX = /^#[0-9A-Fa-f]{6}$/;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The text colour (white or near-black) with the higher contrast on `background`; null unless `#RRGGBB`. */
export function onColorFor(background: string): string | null {
  if (!HEX.test(background)) return null;
  return contrastRatio(background, ON_LIGHT) >= contrastRatio(background, ON_DARK) ? ON_LIGHT : ON_DARK;
}
