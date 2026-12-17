import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('keeps custom font sizes next to text colors', () => {
    expect(cn('text-icon-md text-primary')).toBe('text-icon-md text-primary')
    expect(cn('text-2xs text-on-surface')).toBe('text-2xs text-on-surface')
  })

  it('still resolves conflicts inside each group', () => {
    expect(cn('text-icon-md', 'text-icon-lg')).toBe('text-icon-lg')
    expect(cn('text-2xs', 'text-xs')).toBe('text-xs')
    expect(cn('text-success', 'text-error')).toBe('text-error')
  })
})
