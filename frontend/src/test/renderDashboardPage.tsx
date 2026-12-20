import type { ReactElement } from 'react'
import { Route, Routes } from 'react-router-dom'
import { DashboardContext } from '@/features/dashboard/context/DashboardContext'
import { LeaveGuardProvider } from '@/app/LeaveGuardProvider'
import { renderWithProviders } from './renderWithProviders'
import type { StorefrontSettings } from '@/app/context'

interface Options {
  permissions: string[]
  superAdmin?: boolean
  route?: string
  /** Route pattern when the page reads params (e.g. `/staff/:id/edit`). */
  path?: string
  language?: 'ar' | 'en'
  refreshSettings?: () => Promise<void>
  settings?: StorefrontSettings | null
  /** The layout's `refreshPermissions` (re-reads /me); a no-op by default. */
  refreshPermissions?: () => Promise<void>
}

/** Renders a dashboard page with a signed-in admin (id 1) holding exactly `permissions`. */
export function renderDashboardPage(ui: ReactElement, opts: Options) {
  const { permissions, superAdmin = false, route = '/', path = '/', language = 'en', refreshSettings, settings, refreshPermissions = async () => {} } = opts
  return renderWithProviders(
    <DashboardContext.Provider
      value={{
        isCollapsed: false,
        setIsCollapsed: () => {},
        isMobileOpen: false,
        setIsMobileOpen: () => {},
        adminProfile: {
          id: 1,
          name: 'Me',
          email: 'me@test.test',
          phone: null,
          avatar_url: null,
          locale: language,
          is_super_admin: superAdmin,
          roles: [],
          permissions,
          last_login_at: null,
        },
        userPermissions: permissions,
        userRoles: [],
        refreshPermissions,
      }}
    >
      {/* Same as DashboardLayout: the leave guard wraps every dashboard page. */}
      <LeaveGuardProvider>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="*" element={<div data-testid="elsewhere" />} />
        </Routes>
      </LeaveGuardProvider>
    </DashboardContext.Provider>,
    { route, language, refreshSettings, settings },
  )
}
