import type { ReactElement } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import i18n from '../lib/i18n'
import { ToastProvider } from '../components/ui/Toast/ToastProvider'
import {
  BrandingContext,
  FontContext,
  LanguageContext,
  ThemeContext,
} from '../app/context'
import type { StorefrontSettings } from '../app/context'
import { DESIGN_TOKENS } from '../theme/tokens'
import { CartProvider } from '../features/website/cart/state/CartProvider'

interface RenderOptions {
  route?: string
  language?: 'ar' | 'en'
  setLanguage?: (lang: 'ar' | 'en') => void
  settings?: StorefrontSettings | null
  refreshSettings?: () => Promise<void>
  theme?: 'light' | 'dark'
}

export function renderWithProviders(
  ui: ReactElement,
  opts: RenderOptions = {},
): RenderResult {
  const { route = '/', language = 'ar', setLanguage = () => {}, settings = null, refreshSettings = async () => {}, theme = 'light' } = opts
  // The resources are bundled, so i18next switches synchronously; fail loudly if that ever stops being
  // true instead of rendering the first frame in the previous test's language. setup.ts restores 'ar'
  // after every test so one test's language never leaks into the next.
  void i18n.changeLanguage(language)
  if (i18n.language !== language) {
    throw new Error(`renderWithProviders: i18n did not switch to "${language}" synchronously`)
  }

  return render(
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <ThemeContext.Provider value={{ theme, toggleTheme: () => {} }}>
          <LanguageContext.Provider
            value={{ language, setLanguage, dir: language === 'ar' ? 'rtl' : 'ltr' }}
          >
            <FontContext.Provider
              value={{ activeFont: 'cairo', setFont: () => {}, fontOptions: DESIGN_TOKENS.fonts }}
            >
              <BrandingContext.Provider
                value={{
                  brandName: 'Test Pharmacy',
                  settings,
                  refreshSettings,
                }}
              >
                <CartProvider>
                  {/* A data router like the app's, so `useBlocker` (the leave guard) works in tests. The splat
                      route lets `ui` bring its own <Routes>. */}
                  <RouterProvider router={createMemoryRouter([{ path: '*', element: ui }], { initialEntries: [route] })} />
                </CartProvider>
              </BrandingContext.Provider>
            </FontContext.Provider>
          </LanguageContext.Provider>
        </ThemeContext.Provider>
      </ToastProvider>
    </I18nextProvider>,
  )
}
