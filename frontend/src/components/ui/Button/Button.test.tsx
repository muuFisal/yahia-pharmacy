import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Button } from './Button'
import { ConfirmModal } from '../ConfirmModal/ConfirmModal'
import { CancelOrderDialog } from '@/features/dashboard/orders/components/CancelOrderDialog'
import { renderWithProviders } from '@/test/renderWithProviders'

const isDanger = (el: HTMLElement) => {
  expect(el).toHaveClass('bg-error', 'text-on-error', 'border-on-error-line')
  // Never the brand treatment: no sheen, no on-primary text or hairline, no white text.
  expect(el.className).not.toMatch(/brand-sheen|on-primary|text-white|bg-primary/)
}

describe('Button danger variant', () => {
  it('is a solid error surface with on-error text and hairline, no brand sheen', () => {
    render(<Button variant="danger">Delete</Button>)
    isDanger(screen.getByRole('button', { name: 'Delete' }))
  })

  it('ConfirmModal type danger uses it', () => {
    render(<ConfirmModal isOpen type="danger" onClose={() => {}} onConfirm={() => {}} title="Delete?" message="Gone." confirmText="Yes, delete" />)
    isDanger(screen.getByRole('button', { name: 'Yes, delete' }))
  })

  it('CancelOrderDialog uses it', () => {
    renderWithProviders(<CancelOrderDialog isOpen onClose={() => {}} onSubmit={async () => null} />, { language: 'en' })
    isDanger(screen.getByRole('button', { name: 'Cancel the order' }))
  })
})
