import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { SafeHtml } from './SafeHtml'

describe('SafeHtml', () => {
  it('renders sanitized markup and applies the class', () => {
    const { container } = render(
      <SafeHtml className="prose-x" html={'<p>Hello <b>you</b></p><img src=x onerror=alert(1)><script>alert(2)</script>'} />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root).toHaveClass('prose-x')
    expect(root.innerHTML).toBe('<p>Hello <b>you</b></p>')
  })

  it('never renders a javascript: link', () => {
    const { container } = render(<SafeHtml html={'<a href="javascript:alert(1)">x</a>'} />)
    expect(container.querySelector('a')).toBeNull()
    expect(container).toHaveTextContent('x')
  })
})
