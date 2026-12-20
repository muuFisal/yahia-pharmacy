import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The big 404 / 500 digits are large decorative text (>= 3:1). In dark mode the container stop fails that on the
// neutral palette (#475569 on slate-900 = 2.36:1), so dark mode paints them in the primary only (12.0:1 neutral,
// 5.15:1 for the live brand). Light keeps the primary -> container gradient (>= 5.3:1 at both stops).
describe('error page digits', () => {
  it.each(['NotFoundPage.tsx', 'ServerErrorPage.tsx'])('%s never uses the container as a dark-mode stop', (file) => {
    const source = readFileSync(join(process.cwd(), 'src/pages/errors', file), 'utf8')
    const digits = source.split('\n').find((line) => line.includes('text-display-code')) ?? ''
    expect(digits).toContain('dark:from-primary dark:to-primary ')
    expect(digits).not.toMatch(/dark:(?:from|to|via)-primary-container/)
  })
})
