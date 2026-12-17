import { describe, it, expect } from 'vitest'
import '../../../lib/i18n'
import { fireEvent, render, screen } from '@testing-library/react'
import { ToastProvider } from './ToastProvider'
import { useToast } from '../../../hooks/useToast'
import type { ToastType } from './ToastContext'

const Trigger = ({ type, message }: { type: ToastType; message: string }) => {
  const { showToast } = useToast()
  return <button onClick={() => showToast(message, type)}>fire</button>
}

const fire = (type: ToastType, message: string) => {
  render(
    <ToastProvider>
      <Trigger type={type} message={message} />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByText('fire'))
}

describe('ToastProvider a11y', () => {
  it('announces non-error toasts politely with role=status', () => {
    fire('success', 'saved')
    const toast = screen.getByRole('status')
    expect(toast).toHaveTextContent('saved')
    expect(toast).toHaveAttribute('aria-live', 'polite')
  })

  it('announces errors with role=alert', () => {
    fire('error', 'boom')
    const toast = screen.getByRole('alert')
    expect(toast).toHaveTextContent('boom')
    expect(toast).toHaveAttribute('aria-live', 'assertive')
  })
})
