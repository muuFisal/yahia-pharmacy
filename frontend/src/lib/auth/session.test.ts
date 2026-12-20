import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authStorage } from './authStorage'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return { ...actual, apiClient: { post } }
})

import { redirectToLogin, refreshSession, restoreSession, __resetSessionForTests, __setNavigateForTests } from './session'

/** Public refresh path, reduced to token-or-null. */
const refreshAccessToken = async (): Promise<string | null> => {
  const result = await refreshSession()
  return result.kind === 'ok' ? result.token : null
}

const sessionBody = (token: string) => ({
  data: { status: true, code: 200, message: 'ok', data: { access_token: token, token_type: 'Bearer', expires_in: 900, admin: {} } },
})

describe('session', () => {
  beforeEach(() => {
    post.mockReset()
    authStorage.clear()
    localStorage.clear()
    __resetSessionForTests()
  })

  it('two_concurrent_401s_trigger_one_refresh', async () => {
    let resolve!: (v: unknown) => void
    post.mockReturnValue(new Promise((r) => (resolve = r)))
    const a = refreshAccessToken()
    const b = refreshAccessToken()
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    resolve(sessionBody('new-token'))
    expect(await a).toBe('new-token')
    expect(await b).toBe('new-token')
    expect(post).toHaveBeenCalledTimes(1)
    expect(authStorage.getAccessToken()).toBe('new-token')
  })

  it('redirects_to_login_only_once_when_several_requests_fail_together', () => {
    const navigations: string[] = []
    __setNavigateForTests((url) => navigations.push(url))
    window.history.pushState({}, '', '/admin/dashboard/orders')
    redirectToLogin()
    redirectToLogin()
    redirectToLogin()
    expect(navigations).toEqual(['/admin/login'])
    window.history.pushState({}, '', '/')
  })

  it('never_redirects_from_the_login_page_or_the_storefront', () => {
    const navigations: string[] = []
    __setNavigateForTests((url) => navigations.push(url))
    window.history.pushState({}, '', '/admin/login')
    redirectToLogin()
    window.history.pushState({}, '', '/products')
    redirectToLogin()
    expect(navigations).toEqual([])
    window.history.pushState({}, '', '/')
  })

  it('refresh_failure_clears_token', async () => {
    authStorage.setAccessToken('stale')
    post.mockRejectedValue({ response: { status: 401, data: { code: 'UNAUTHENTICATED', message: 'no' } } })
    expect(await refreshAccessToken()).toBeNull()
    expect(authStorage.getAccessToken()).toBeNull()
  })

  it('a_malformed_refresh_body_is_a_failure', async () => {
    post.mockResolvedValue({ data: {} })
    expect(await refreshAccessToken()).toBeNull()
  })

  it('restoreSession_is_true_without_a_call_when_a_token_exists', async () => {
    authStorage.setAccessToken('t')
    expect(await restoreSession()).toBe(true)
    expect(post).not.toHaveBeenCalled()
  })

  it('restoreSession_refreshes_from_the_cookie_when_no_token', async () => {
    post.mockResolvedValue(sessionBody('t2'))
    expect(await restoreSession()).toBe(true)
    expect(authStorage.getAccessToken()).toBe('t2')
  })

  it('never_persists_the_token_and_releases_the_cross_tab_lease', async () => {
    post.mockResolvedValue(sessionBody('secret-token'))
    await refreshAccessToken()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('a_disabled_account_clears_the_token_and_leaves_a_login_notice', async () => {
    post.mockRejectedValue({ response: { status: 403, data: { code: 'ACCOUNT_DISABLED', message: 'off' } } })
    expect(await refreshAccessToken()).toBeNull()
    const { consumeLoginNotice } = await import('./session')
    expect(consumeLoginNotice()).toBe('accountDisabled')
    expect(consumeLoginNotice()).toBeNull()
  })
  it('a_network_failure_keeps_the_token_and_reports_unknown', async () => {
    authStorage.setAccessToken('keep')
    post.mockRejectedValue({ isAxiosError: true, message: 'Network Error' })
    expect(await refreshAccessToken()).toBeNull()
    expect(authStorage.getAccessToken()).toBe('keep')
  })

  it('a_429_is_transient_keeps_the_token_and_carries_retryAfter', async () => {
    authStorage.setAccessToken('keep')
    post.mockRejectedValue({ response: { status: 429, data: { code: 'TOO_MANY_REQUESTS' }, headers: { 'retry-after': '7' } } })
    const result = await refreshSession()
    expect(result.kind).toBe('transient')
    if (result.kind === 'transient') expect(result.retryAfter).toBe(7)
    expect(authStorage.getAccessToken()).toBe('keep')
    await expect(restoreSession()).resolves.toBe(true) // token still present: no logout
  })

  it('a_5xx_keeps_the_token_and_restoreSession_throws_instead_of_saying_guest', async () => {
    post.mockRejectedValue({ response: { status: 502, data: {} } })
    await expect(restoreSession()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    post.mockResolvedValue(sessionBody('ok'))
    expect(await restoreSession()).toBe(true)
  })

  it('proceeds_in_tab_when_localStorage_is_unavailable', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    post.mockResolvedValue(sessionBody('t3'))
    expect(await refreshAccessToken()).toBe('t3')
    spy.mockRestore()
  })
})
