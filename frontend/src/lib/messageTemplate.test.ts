import { describe, expect, it } from 'vitest'
import { fillTemplate } from './messageTemplate'

describe('fillTemplate', () => {
  it('substitutes only the allow-listed placeholders and leaves the rest literal', () => {
    expect(fillTemplate('{brand} #{number} {name} {{brand}} {}', { brand: 'Acme', number: 'YP-1' })).toBe(
      'Acme #YP-1 {name} {Acme} {}',
    )
  })

  it('never re-expands a value that itself looks like a placeholder', () => {
    expect(fillTemplate('{name} / {brand}', { name: '{brand}', brand: 'Acme' })).toBe('{brand} / Acme')
  })

  it('does not read inherited object keys', () => {
    expect(fillTemplate('{constructor} {toString}', {})).toBe('{constructor} {toString}')
  })
})
