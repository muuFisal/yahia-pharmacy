import { describe, expect, it } from 'vitest'
import { productSeoOptions } from './catalogSeo'
import { product } from '../test/fixtures'

describe('catalogSeo', () => {
  it('limits the description by code points and trims the end like Str::limit', () => {
    const text = `${'a'.repeat(158)} 😀😀😀`
    const { description } = productSeoOptions(product({ description_display: text }), 'https://x.test')
    expect(description).toBe(`${'a'.repeat(158)} 😀`)
  })

  it('trims trailing whitespace left by the cut', () => {
    const text = `${'b'.repeat(159)} tail`
    expect(productSeoOptions(product({ description_display: text }), 'https://x.test').description).toBe('b'.repeat(159))
  })
})
