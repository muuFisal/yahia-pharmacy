import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import apiClient from './client'
import i18n from '../i18n'
import { authStorage } from '../auth/authStorage'
import { __resetSessionForTests } from '../auth/session'

/**
 * The real request/response interceptors run; only the transport adapter is replaced,
 * so no network is used. The adapter records the final config the interceptors produced.
 */
function respond(status: number, config: InternalAxiosRequestConfig, data: unknown = {}) {
  const response = { data, status, statusText: '', headers: {}, config }
  if (status >= 400) {
    return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response))
  }
  return Promise.resolve(response)
}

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

const defaultAdapter = apiClient.defaults.adapter

describe('apiClient interceptors', () => {
  beforeEach(() => {
    authStorage.clear()
    localStorage.clear()
    __resetSessionForTests()
  })
  afterEach(async () => {
    apiClient.defaults.adapter = defaultAdapter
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

  it('clears the token when a 401 cannot be recovered by a refresh', async () => {
    authStorage.setAccessToken('tok123')
    // every call (the original and the refresh) answers 401
    apiClient.defaults.adapter = makeAdapter(401, [])
    await expect(
      apiClient.get('/v1/admin/products', { adapter: makeAdapter(401, []) }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBeNull()
  })

  it('retries_original_request_after_refresh', async () => {
    authStorage.setAccessToken('old')
    const seen: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = (config) => {
      seen.push(config)
      if (config.url === '/v1/admin/auth/refresh') {
        return respond(200, config, { data: { access_token: 'new' } })
      }
      const bearer = config.headers.get('Authorization')
      return bearer === 'Bearer new' ? respond(200, config, { ok: true }) : respond(401, config)
    }
    apiClient.defaults.adapter = adapter // the refresh call is issued by the session module
    const res = await apiClient.get('/v1/admin/products', { adapter })
    expect(res.data).toEqual({ ok: true })
    expect(seen.map((c) => c.url)).toEqual([
      '/v1/admin/products',
      '/v1/admin/auth/refresh',
      '/v1/admin/products',
    ])
    expect(authStorage.getAccessToken()).toBe('new')
  })

  it('retries_only_once_when_the_replay_is_still_401', async () => {
    authStorage.setAccessToken('old')
    const seen: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = (config) => {
      seen.push(config)
      if (config.url === '/v1/admin/auth/refresh') return respond(200, config, { data: { access_token: 'new' } })
      return respond(401, config)
    }
    apiClient.defaults.adapter = adapter // the refresh call is issued by the session module
    apiClient.defaults.adapter = adapter // the refresh call is issued by the session module
    await expect(apiClient.get('/v1/admin/products', { adapter })).rejects.toBeInstanceOf(AxiosError)
    expect(seen.filter((c) => c.url === '/v1/admin/products')).toHaveLength(2)
    expect(seen.filter((c) => c.url === '/v1/admin/auth/refresh')).toHaveLength(1)
  })

  it('does_not_refresh_on_login_401', async () => {
    const seen: InternalAxiosRequestConfig[] = []
    await expect(
      apiClient.post('/v1/admin/auth/login', {}, { adapter: makeAdapter(401, seen) }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(seen).toHaveLength(1)
  })

  it('force_logs_out_on_403_ACCOUNT_DISABLED', async () => {
    authStorage.setAccessToken('tok')
    const adapter: AxiosAdapter = (config) =>
      respond(403, config, { status: false, code: 'ACCOUNT_DISABLED', message: 'off' })
    await expect(apiClient.get('/v1/admin/staff', { adapter })).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBeNull()
    const { consumeLoginNotice } = await import('../auth/session')
    expect(consumeLoginNotice()).toBe('accountDisabled')
  })

  it('leaves_a_plain_403_alone', async () => {
    authStorage.setAccessToken('tok')
    const adapter: AxiosAdapter = (config) =>
      respond(403, config, { status: false, code: 'FORBIDDEN', message: 'no' })
    await expect(apiClient.get('/v1/admin/staff', { adapter })).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBe('tok')
  })

  it('keeps the token on a 401 from a non-admin request', async () => {
    authStorage.setAccessToken('tok123')
    await expect(
      apiClient.get('/v1/storefront/settings', { adapter: makeAdapter(401, []) }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBe('tok123')
  })

  it('two_concurrent_401s_trigger_one_refresh_and_both_replay', async () => {
    authStorage.setAccessToken('old')
    const seen: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = (config) => {
      seen.push(config)
      if (config.url === '/v1/admin/auth/refresh') return respond(200, config, { data: { access_token: 'new' } })
      return config.headers.get('Authorization') === 'Bearer new' ? respond(200, config, { ok: config.url }) : respond(401, config)
    }
    apiClient.defaults.adapter = adapter
    const [a, b] = await Promise.all([
      apiClient.get('/v1/admin/a', { adapter }),
      apiClient.get('/v1/admin/b', { adapter }),
    ])
    expect(a.data).toEqual({ ok: '/v1/admin/a' })
    expect(b.data).toEqual({ ok: '/v1/admin/b' })
    expect(seen.filter((c) => c.url === '/v1/admin/auth/refresh')).toHaveLength(1)
  })

  it('a_failed_refresh_rejects_every_queued_request_and_clears_the_token_once', async () => {
    authStorage.setAccessToken('old')
    const seen: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = (config) => {
      seen.push(config)
      return respond(401, config)
    }
    apiClient.defaults.adapter = adapter
    const results = await Promise.allSettled([
      apiClient.get('/v1/admin/a', { adapter }),
      apiClient.get('/v1/admin/b', { adapter }),
    ])
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    expect(authStorage.getAccessToken()).toBeNull()
    expect(seen.filter((c) => c.url === '/v1/admin/auth/refresh')).toHaveLength(1)
  })

  it('a_transient_refresh_failure_rejects_the_request_but_keeps_the_token', async () => {
    authStorage.setAccessToken('old')
    const adapter: AxiosAdapter = (config) =>
      config.url === '/v1/admin/auth/refresh' ? respond(503, config, {}) : respond(401, config)
    apiClient.defaults.adapter = adapter
    await expect(apiClient.get('/v1/admin/a', { adapter })).rejects.toBeInstanceOf(AxiosError)
    expect(authStorage.getAccessToken()).toBe('old')
  })
})
