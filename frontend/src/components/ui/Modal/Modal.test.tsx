import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../../../lib/i18n'
import { Modal } from './Modal'
import { ConfirmModal } from '../ConfirmModal/ConfirmModal'

const Harness = ({ onClose }: { onClose?: () => void }) => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>opener</button>
      <Modal
        isOpen={open}
        onClose={() => {
          onClose?.()
          setOpen(false)
        }}
        title="Dialog title"
      >
        <input aria-label="first field" />
        <button>last action</button>
      </Modal>
    </>
  )
}

describe('Modal', () => {
  it('is a named modal dialog with a labelled close button', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByText('opener'))

    const dialog = screen.getByRole('dialog', { name: 'Dialog title' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('button', { name: i18n.t('common:a11y.close') })).toBeInTheDocument()
  })

  it('moves focus in on open, traps Tab, and returns focus to the opener on Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    const opener = screen.getByText('opener')
    await user.click(opener)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('button', { name: i18n.t('common:a11y.close') })).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('first field')).toHaveFocus()
    await user.tab()
    expect(screen.getByText('last action')).toHaveFocus()
    await user.tab()
    // Wraps to the first focusable element instead of leaving the dialog.
    expect(screen.getByRole('button', { name: i18n.t('common:a11y.close') })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByText('last action')).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })

  it('locks body scroll while open and restores the previous value on close', async () => {
    const user = userEvent.setup()
    document.body.style.overflow = 'clip'
    render(<Harness />)
    await user.click(screen.getByText('opener'))
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')
    expect(document.body.style.overflow).toBe('clip')
    document.body.style.overflow = ''
  })

  it('ConfirmModal is named and described by its own heading and message, and ignores Escape while loading', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { rerender } = render(
      <ConfirmModal isOpen onClose={onClose} onConfirm={() => {}} title="Delete it?" message="This cannot be undone." />,
    )
    const dialog = screen.getByRole('dialog', { name: 'Delete it?' })
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.')

    rerender(
      <ConfirmModal isOpen isLoading onClose={onClose} onConfirm={() => {}} title="Delete it?" message="This cannot be undone." />,
    )
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()

    rerender(<ConfirmModal isOpen onClose={onClose} onConfirm={() => {}} title="Delete it?" message="This cannot be undone." />)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
