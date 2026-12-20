import { describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { renderWithProviders } from '../test/renderWithProviders'
import { useFormPage } from '../hooks/useFormPage'
import { LeaveGuardProvider } from './LeaveGuardProvider'
import { useConfirmLeave } from './leaveGuardContext'

const Form = ({ warnOnLeave = true }: { warnOnLeave?: boolean }) => {
  const navigate = useNavigate()
  const { values, setValue, submit } = useFormPage({ initial: { name: '' }, warnOnLeave })
  return (
    <>
      <input aria-label="name" value={values.name} onChange={(e) => setValue('name', e.target.value)} />
      <button onClick={() => void submit(async () => 'ok', 'Saved', '/list')}>save</button>
      <button onClick={() => navigate('/list')}>go-programmatic</button>
      <button onClick={() => navigate('/form?tab=2')}>same-page-query</button>
      <Link to="/list">go-link</Link>
    </>
  )
}

const renderApp = (warnOnLeave = true) =>
  renderWithProviders(
    <LeaveGuardProvider>
      <Routes>
        <Route path="/form" element={<Form warnOnLeave={warnOnLeave} />} />
        <Route path="/list" element={<p>LIST</p>} />
      </Routes>
    </LeaveGuardProvider>,
    { route: '/form', language: 'en' },
  )

describe('LeaveGuardProvider + useFormPage (in-app navigation guard)', () => {
  it('lets a clean form navigate freely', () => {
    renderApp()
    fireEvent.click(screen.getByText('go-link'))
    expect(screen.getByText('LIST')).toBeInTheDocument()
  })

  it('asks before leaving a dirty form by link; "Stay here" keeps the edits', async () => {
    renderApp()
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('go-link'))
    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stay here' }))
    expect(screen.queryByText('LIST')).toBeNull()
    expect(screen.getByLabelText('name')).toHaveValue('edited')
  })

  it('asks on programmatic navigation too, and "Discard and leave" proceeds', async () => {
    renderApp()
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('go-programmatic'))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard and leave' }))
    expect(await screen.findByText('LIST')).toBeInTheDocument()
  })

  it('never blocks the form\'s own redirect after a successful save', async () => {
    renderApp()
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('save'))
    expect(await screen.findByText('LIST')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps guarding edits made while a save without a redirect is in flight', async () => {
    let finishSave: (() => void) | null = null
    const StayForm = () => {
      const navigate = useNavigate()
      const { values, setValue, submit } = useFormPage({ initial: { name: '' } })
      return (
        <>
          <input aria-label="name" value={values.name} onChange={(e) => setValue('name', e.target.value)} />
          <button
            onClick={() =>
              void submit(
                () =>
                  new Promise<string>((resolve) => {
                    finishSave = () => resolve('ok')
                  }),
                'Saved',
              )
            }
          >
            save-stay
          </button>
          <button onClick={() => navigate('/list')}>go-programmatic</button>
        </>
      )
    }
    renderWithProviders(
      <LeaveGuardProvider>
        <Routes>
          <Route path="/form" element={<StayForm />} />
          <Route path="/list" element={<p>LIST</p>} />
        </Routes>
      </LeaveGuardProvider>,
      { route: '/form', language: 'en' },
    )
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'first' } })
    fireEvent.click(screen.getByText('save-stay'))
    // Edited again while the save is still running: these edits are not part of the saved payload.
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'first and more' } })
    await act(async () => {
      finishSave?.()
    })
    fireEvent.click(screen.getByText('go-programmatic'))
    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument()
    expect(screen.queryByText('LIST')).toBeNull()
  })

  it('a save without a redirect and without later edits leaves the form free to navigate', async () => {
    let finishSave: (() => void) | null = null
    const StayForm = () => {
      const navigate = useNavigate()
      const { values, setValue, submit } = useFormPage({ initial: { name: '' } })
      return (
        <>
          <input aria-label="name" value={values.name} onChange={(e) => setValue('name', e.target.value)} />
          <button
            onClick={() =>
              void submit(
                () =>
                  new Promise<string>((resolve) => {
                    finishSave = () => resolve('ok')
                  }),
                'Saved',
              )
            }
          >
            save-stay
          </button>
          <button onClick={() => navigate('/list')}>go-programmatic</button>
        </>
      )
    }
    renderWithProviders(
      <LeaveGuardProvider>
        <Routes>
          <Route path="/form" element={<StayForm />} />
          <Route path="/list" element={<p>LIST</p>} />
        </Routes>
      </LeaveGuardProvider>,
      { route: '/form', language: 'en' },
    )
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'first' } })
    fireEvent.click(screen.getByText('save-stay'))
    await act(async () => {
      finishSave?.()
    })
    fireEvent.click(screen.getByText('go-programmatic'))
    expect(await screen.findByText('LIST')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ignores query-only changes on the same page and forms that opted out', async () => {
    const { unmount } = renderApp()
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('same-page-query'))
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()

    renderApp(false)
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('go-link'))
    expect(await screen.findByText('LIST')).toBeInTheDocument()
  })
  it('scopes the logout discard pass to the logout redirect: a navigation during the in-flight logout still asks', async () => {
    let finishLogout: (() => void) | null = null
    const Logout = () => {
      const navigate = useNavigate()
      const confirmLeave = useConfirmLeave()
      const logout = async () => {
        if (!(await confirmLeave('/admin/login'))) return
        await new Promise<void>((resolve) => {
          finishLogout = resolve
        })
        navigate('/admin/login', { replace: true })
      }
      return <button onClick={() => void logout()}>logout</button>
    }
    renderWithProviders(
      <LeaveGuardProvider>
        <Logout />
        <Routes>
          <Route path="/form" element={<Form />} />
          <Route path="/list" element={<p>LIST</p>} />
          <Route path="/admin/login" element={<p>LOGIN</p>} />
        </Routes>
      </LeaveGuardProvider>,
      { route: '/form', language: 'en' },
    )
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'edited' } })
    fireEvent.click(screen.getByText('logout'))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard and leave' }))
    await act(async () => {})

    // The revoke is still in flight: another navigation must not consume the pass.
    fireEvent.click(screen.getByText('go-link'))
    fireEvent.click(await screen.findByRole('button', { name: 'Stay here' }))
    expect(screen.queryByText('LIST')).toBeNull()

    await act(async () => {
      finishLogout?.()
    })
    expect(await screen.findByText('LOGIN')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
