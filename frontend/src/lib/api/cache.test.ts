import { afterEach, describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { apiCache } from './cache'

describe('apiCache.buildCacheKey language', () => {
  afterEach(async () => {
    await i18n.changeLanguage('ar')
  })

  it('follows_i18n_changeLanguage', async () => {
    await i18n.changeLanguage('en')
    expect(apiCache.buildCacheKey('products')).toContain('|lang:en|')
    await i18n.changeLanguage('ar')
    expect(apiCache.buildCacheKey('products')).toContain('|lang:ar|')
  })

  it('does_not_read_the_language_localStorage_key', async () => {
    await i18n.changeLanguage('ar')
    localStorage.setItem('language', 'en')
    expect(apiCache.buildCacheKey('products')).toContain('|lang:ar|')
  })

  it('explicit_lang_argument_wins', () => {
    expect(apiCache.buildCacheKey('products', undefined, 'en')).toContain('|lang:en|')
  })
})
