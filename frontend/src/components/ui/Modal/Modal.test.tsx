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
  it('renders through a portal into document.body, outside the caller tree', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    await user.click(screen.getByText('opener'))
    const dialog = screen.getByRole('dialog')
    expect(container.contains(dialog)).toBe(false)
    expect(document.body.contains(dialog)).toBe(true)
  })

  it('makes the background inert and aria-hidden while open and restores it on close', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    const outside = document.createElement('div')
    outside.setAttribute('inert', '')
    document.body.appendChild(outside)
    await user.click(screen.getByText('opener'))
    expect(container).toHaveAttribute('inert')
    expect(container).toHaveAttribute('aria-hidden', 'true')
    const dialog = screen.getByRole('dialog')
    expect(dialog.closest('[inert]')).toBeNull()

    await user.keyboard('{Escape}')
    expect(container).not.toHaveAttribute('inert')
    expect(container).not.toHaveAttribute('aria-hidden')
    // An element that was already inert before the dialog opened stays inert.
    expect(outside).toHaveAttribute('inert')
    outside.remove()
  })

  it('stacked dialogs: the lower dialog is inert while the upper one is open, then interactive again', async () => {
    const user = userEvent.setup()
    const Stack = () => {
      const [outer, setOuter] = useState(false)
      const [inner, setInner] = useState(false)
      return (
        <>
          <button onClick={() => setOuter(true)}>open outer</button>
          <Modal isOpen={outer} onClose={() => setOuter(false)} title="Outer">
            <button onClick={() => setInner(true)}>open inner</button>
            <Modal isOpen={inner} onClose={() => setInner(false)} title="Inner">
              <button>inner action</button>
            </Modal>
          </Modal>
        </>
      )
    }
    const { container } = render(<Stack />)
    await user.click(screen.getByText('open outer'))
    const outer = screen.getByRole('dialog', { name: 'Outer' })
    const openInner = screen.getByText('open inner')
    await user.click(openInner)
    expect(screen.getByRole('dialog', { name: 'Inner' }).closest('[inert]')).toBeNull()
    expect(outer.closest('[inert]')).not.toBeNull()
    expect(container).toHaveAttribute('inert')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull()
    expect(outer.closest('[inert]')).toBeNull()
    expect(container).toHaveAttribute('inert')
    expect(openInner).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(container).not.toHaveAttribute('inert')
    expect(screen.getByText('open outer')).toHaveFocus()
  })

  it('skips hidden, inert and disabled controls in the Tab trap', async () => {
    const user = userEvent.setup()
    render(
      <Modal isOpen onClose={() => {}} title="Trap">
        <button>visible action</button>
        <button hidden>hidden attr</button>
        <div style={{ display: 'none' }}>
          <button>display none</button>
        </div>
        <button style={{ visibility: 'hidden' }}>visibility hidden</button>
        <div inert>
          <button>inert child</button>
        </div>
        <fieldset disabled>
          <button>fieldset disabled</button>
        </fieldset>
      </Modal>,
    )
    const close = screen.getByRole('button', { name: i18n.t('common:a11y.close') })
    close.focus()
    await user.tab({ shift: true })
    expect(screen.getByText('visible action')).toHaveFocus()
    await user.tab()
    expect(close).toHaveFocus()
  })
  it('sibling dialogs closed out of order keep the background inert until the last one closes', async () => {
    const user = userEvent.setup()
    const Siblings = () => {
      const [a, setA] = useState(true)
      const [b, setB] = useState(false)
      return (
        <>
          <button onClick={() => setB(true)}>open b</button>
          <Modal isOpen={a} onClose={() => setA(false)} title="A">
            <button onClick={() => setB(true)}>open b from a</button>
          </Modal>
          <Modal isOpen={b} onClose={() => setB(false)} title="B">
            <button onClick={() => setA(false)}>close a</button>
            <button onClick={() => setB(false)}>close b</button>
          </Modal>
        </>
      )
    }
    const { container } = render(<Siblings />)
    await user.click(screen.getByText('open b from a'))
    const b = screen.getByRole('dialog', { name: 'B' })
    await user.click(screen.getByText('close a'))
    expect(screen.queryByRole('dialog', { name: 'A' })).toBeNull()
    expect(container).toHaveAttribute('inert')
    expect(b.closest('[inert]')).toBeNull()
    await user.click(screen.getByText('close b'))
    expect(container).not.toHaveAttribute('inert')
    expect(container).not.toHaveAttribute('aria-hidden')
  })
})
