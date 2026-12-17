import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import apiClient from './client'
import i18n from '../i18n'
import { authStorage } from '../auth/authStorage'

/**
 * The real request/response interceptors run; only the transport adapter is replaced,
 * so no network is used. The adapter records the final config the interceptors produced.
 */
function makeAdapter(status: number, seen: InternalAxiosRequestConfig[]): AxiosAdapter {
  return (config) => {
    seen.push(config)
    const response = { data: {}, status, statusText: '', headers: {}, config }
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response))
    }
    return Promise.resolve(response)
  }
}

describe('apiClient interceptors', () => {
  beforeEach(() => {
    authStorage.clear()
  })
  afterEach(async () => {
    authStorage.clear()
    await i18n.changeLanguage('ar')
  })

  it('attaches the Bearer token only to /v1/admin/ requests', async () => {
    authStorage.setAccessToken('tok123')
    const seen: InternalAxiosRequestConfig[] = []
    await apiClient.get('/v1/admin/products', { adapter: makeAdapter(200, seen) })
    await apiClient.get('/v1/storefront/settings', { adapter: makeAdapter(200, seen) })
    expect(seen[0].headers.get('Authorization')).toBe('Bearer tok123')
    expect(seen[1].headers.get('Authorization')).toBeFalsy()
  })

  it('does not send an Authorization header on admin requests when there is no token', async () => {
    const seen: InternalAxiosRequestConfig[] = []
    await apiClient.get('/v1/admin/products', { adapter: makeAdapter(200, seen) })
    expect(seen[0].headers.get('Authorization')).toBeFalsy()
  })

  it('sends Accept-Language equal to i18n.language', async () => {
    const seen: InternalAxiosRequestConfig[] = []
    await i18n.changeLanguage('en')
    await apiClient.get('/v1/storefront/settings', { adapter: makeAdapter(200, seen) })
    await i18n.changeLanguage('ar')
    await apiClient.get('/v1/storefront/settings', { adapter: makeAdapter(200, seen) })
    expect(seen[0].headers.get('Accept-Language')).toBe('en')
    expect(seen[1].headers.get('Accept-Language')).toBe('ar')
  })

  it('clears the token on a 401 from an admin request', async () => {
    authStorage.setAccessToken('tok123')
    await expect(
      apiClient.get('/v1/admin/products', { adapter: makeAdapter(401, []) }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBeNull()
  })

  it('keeps the token on a 401 from a non-admin request', async () => {
    authStorage.setAccessToken('tok123')
    await expect(
      apiClient.get('/v1/storefront/settings', { adapter: makeAdapter(401, []) }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBe('tok123')
  })
})
