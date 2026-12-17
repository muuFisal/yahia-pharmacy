import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Card } from '../components/ui/Card/Card'
import { Button } from '../components/ui/Button/Button'

// Consumers override light classes through cn()/tailwind-merge. The dark side
// must stay a separate `dark:` class so the override does not wipe it, exactly
// like the raw `dark:` classes it replaced.
describe('token classes survive className overrides', () => {
  it('Card keeps its dark border and background when a consumer overrides the light ones', () => {
    const { container } = render(
      <Card className="bg-surface dark:bg-panel border border-outline-variant/30">x</Card>,
    )
    const cls = (container.firstChild as HTMLElement).className.split(' ')
    expect(cls).toContain('dark:border-outline-soft')
    expect(cls).toContain('dark:bg-panel')
    expect(cls).not.toContain('dark:bg-card-surface')
  })

  it('outline Button keeps its dark border when a consumer sets a border color', () => {
    const { getByRole } = render(
      <Button variant="outline" className="border-primary/30">
        x
      </Button>,
    )
    const cls = getByRole('button').className.split(' ')
    expect(cls).toContain('dark:border-divider')
    expect(cls).not.toContain('border-divider')
  })
})
