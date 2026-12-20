import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Switch } from './Switch'

describe('Switch accessible name and description', () => {
  it('is named by its visible label and described by its description and error (row layout)', () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onChange={onChange} label="Accept orders" description="Shows the order button" error="Required" />)
    const toggle = screen.getByRole('switch', { name: 'Accept orders' })
    expect(toggle).toHaveAccessibleDescription('Shows the order button Required')
    expect(toggle).toHaveAttribute('aria-invalid', 'true')
    fireEvent.click(screen.getByText('Accept orders'))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('has no description when none is given', () => {
    render(<Switch checked onChange={() => {}} label="Visible" />)
    expect(screen.getByRole('switch', { name: 'Visible' })).not.toHaveAttribute('aria-describedby')
  })

  it('standalone: named by ariaLabel, or by its label when no ariaLabel is given', () => {
    render(
      <>
        <Switch standalone checked onChange={() => {}} ariaLabel="Toggle row 1" />
        <Switch standalone checked onChange={() => {}} label="Toggle row 2" />
      </>,
    )
    expect(screen.getByRole('switch', { name: 'Toggle row 1' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Toggle row 2' })).toBeInTheDocument()
  })
})
