import type { ReactElement } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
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
}

export function renderWithProviders(
  ui: ReactElement,
  opts: RenderOptions = {},
): RenderResult {
  const { route = '/', language = 'ar', setLanguage = () => {}, settings = null, refreshSettings = async () => {} } = opts
  void i18n.changeLanguage(language)

  return render(
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <ThemeContext.Provider value={{ theme: 'light', toggleTheme: () => {} }}>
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
                  <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
                </CartProvider>
              </BrandingContext.Provider>
            </FontContext.Provider>
          </LanguageContext.Provider>
        </ThemeContext.Provider>
      </ToastProvider>
    </I18nextProvider>,
  )
}
