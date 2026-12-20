import { describe, expect, it } from 'vitest'
import { isSameValue } from './sameValue'

describe('isSameValue (form dirty tracking)', () => {
  it('ignores key order and undefined keys, like an untouched form', () => {
    expect(isSameValue({ a: 1, b: { x: 'y' } }, { b: { x: 'y' }, a: 1 })).toBe(true)
    expect(isSameValue({ a: 1, gone: undefined }, { a: 1 })).toBe(true)
  })

  it('sees a different file even though JSON would print both as {}', () => {
    const one = new File(['a'], 'a.png')
    const two = new File(['b'], 'b.png')
    expect(JSON.stringify({ image: one }) === JSON.stringify({ image: two })).toBe(true)
    expect(isSameValue({ image: one }, { image: two })).toBe(false)
    expect(isSameValue({ image: one }, { image: one })).toBe(true)
  })

  it('compares arrays in order, nested values and dates', () => {
    expect(isSameValue([1, [2, 3]], [1, [2, 3]])).toBe(true)
    expect(isSameValue([1, 2], [2, 1])).toBe(false)
    expect(isSameValue({ d: new Date(5) }, { d: new Date(5) })).toBe(true)
    expect(isSameValue({ a: '1' }, { a: 1 })).toBe(false)
    expect(isSameValue(null, {})).toBe(false)
  })
})
