import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../test/renderWithProviders'
import i18n from '../../../lib/i18n'
import { RichTextEditor } from './RichTextEditor'

const renderEditor = (onChange = vi.fn()) =>
  renderWithProviders(<RichTextEditor value="" onChange={onChange} />, { language: 'en' })

describe('RichTextEditor', () => {
  it('offers no buttons whose output the sanitizer would drop', () => {
    renderEditor()
    for (const key of ['strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'foreColor', 'bgColor']) {
      expect(screen.queryByTitle(i18n.t(`common:editor.${key}`, { lng: 'en' }))).toBeNull()
    }
    expect(screen.getByTitle(i18n.t('common:editor.bold', { lng: 'en' }))).toBeInTheDocument()
  })

  it('sanitizes the incoming value', () => {
    const { container } = renderWithProviders(
      <RichTextEditor value={'<p>ok</p><img src=x onerror=alert(1)><script>alert(1)</script>'} onChange={() => {}} />,
      { language: 'en' },
    )
    expect(container.querySelector('[contenteditable]')?.innerHTML).toBe('<p>ok</p>')
  })

  it('rejects an unsafe link URL with an inline error', () => {
    renderEditor()
    fireEvent.click(screen.getByTitle(i18n.t('common:editor.insertLink', { lng: 'en' })))
    fireEvent.change(screen.getByLabelText(i18n.t('common:editor.linkUrl', { lng: 'en' })), {
      target: { value: 'javascript:alert(1)' },
    })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('common:editor.insert', { lng: 'en' }) }))
    expect(screen.getByText(i18n.t('common:editor.linkUrlInvalid', { lng: 'en' }))).toBeInTheDocument()
  })

  it('disables every toolbar control and the editing surface itself when disabled (not only by a parent fieldset)', () => {
    const { container } = renderWithProviders(<RichTextEditor value="<p>x</p>" onChange={vi.fn()} disabled />, { language: 'en' })
    const controls = Array.from(container.querySelectorAll('button, select'))
    expect(controls.length).toBeGreaterThan(5)
    for (const control of controls) expect(control).toBeDisabled()
    expect(container.querySelector('[contenteditable]')).toHaveAttribute('contenteditable', 'false')
  })
})
