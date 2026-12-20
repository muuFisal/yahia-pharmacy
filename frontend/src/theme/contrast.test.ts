import { describe, expect, it } from 'vitest'
import { contrastRatio, onColorFor } from './contrast'

// Same fixtures as backend/tests/Unit/Support/ColorContrastTest.php.
const FIXTURES: Array<[string, string, string]> = [
  ['live light primary', '#C8262E', '#FFFFFF'],
  ['live dark primary', '#F0525B', '#020617'],
  ['neutral light primary', '#475569', '#FFFFFF'],
  ['neutral dark primary', '#CBD5E1', '#020617'],
  ['white', '#FFFFFF', '#020617'],
  ['black', '#000000', '#FFFFFF'],
  ['lowercase input', '#c8262e', '#FFFFFF'],
  ['unusual light error', '#FFB3B3', '#020617'],
  ['default light error', '#DC2626', '#FFFFFF'],
  ['default dark error', '#F87171', '#020617'],
]

describe('onColorFor', () => {
  it.each(FIXTURES)('%s: %s -> %s', (_name, background, expected) => {
    expect(onColorFor(background)).toBe(expected)
  })

  it('rejects anything but #RRGGBB', () => {
    expect(onColorFor('red')).toBeNull()
    expect(onColorFor('#fff')).toBeNull()
  })

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 3)
    expect(contrastRatio('#F0525B', '#F0525B')).toBeCloseTo(1, 3)
  })
})
