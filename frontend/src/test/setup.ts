import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import i18n from '../lib/i18n'

afterEach(async () => {
  cleanup()
  localStorage.clear()
  // renderWithProviders (and some tests) switch the shared i18n instance; restore the app default
  // so no test inherits the previous test's language.
  if (i18n.language !== 'ar') await i18n.changeLanguage('ar')
})
