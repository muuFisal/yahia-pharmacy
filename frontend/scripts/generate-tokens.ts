/**
 * Writes src/theme/tokens.css from DESIGN_TOKENS.colors (src/theme/tokens.ts).
 * Run with `npm run tokens:generate` (Node runs .ts natively).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTokensCss } from '../src/theme/tokensCss.ts';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'theme', 'tokens.css');
writeFileSync(out, renderTokensCss(), 'utf8');
console.log(`tokens written to ${out}`);
