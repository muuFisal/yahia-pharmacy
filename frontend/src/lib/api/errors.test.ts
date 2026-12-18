import { describe, expect, it } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ApiError, toApiError } from './errors'

const config = { headers: {} } as InternalAxiosRequestConfig

function axiosFail(status: number, body: unknown): AxiosError {
  const response = { data: body, status, statusText: '', headers: {}, config }
  return new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response)
}

describe('toApiError', () => {
  it('maps_a_422_envelope_to_field_errors', () => {
    const err = toApiError(
      axiosFail(422, {
        status: false,
        code: 'VALIDATION_ERROR',
        message: 'Invalid',
        errors: { email: ['Bad email', 'Second'], password: ['Short'] },
      }),
    )
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(422)
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.message).toBe('Invalid')
    expect(err.getFieldError('email')).toBe('Bad email')
    expect(err.getFieldError('password')).toBe('Short')
    expect(err.getFieldError('missing')).toBeUndefined()
  })

  it('maps_a_network_failure_to_NETWORK_ERROR', () => {
    const err = toApiError(new AxiosError('Network Error', 'ERR_NETWORK', config))
    expect(err.status).toBe(0)
    expect(err.code).toBe('NETWORK_ERROR')
    expect(err.fields).toEqual({})
  })

  it('keeps_the_code_of_a_non_validation_error', () => {
    const err = toApiError(axiosFail(403, { status: false, code: 'ACCOUNT_DISABLED', message: 'off' }))
    expect(err.status).toBe(403)
    expect(err.code).toBe('ACCOUNT_DISABLED')
  })

  it('falls_back_to_HTTP_status_code_when_the_body_has_none', () => {
    const err = toApiError(axiosFail(502, '<html>bad gateway</html>'))
    expect(err.code).toBe('HTTP_502')
  })

  it('returns_an_existing_ApiError_untouched_and_wraps_unknown_values', () => {
    const original = new ApiError('x', 400, 'X', {})
    expect(toApiError(original)).toBe(original)
    expect(toApiError('boom').code).toBe('UNKNOWN_ERROR')
  })

  it('reads_retry_after_seconds_from_a_429', () => {
    const response = { data: { code: 'TOO_MANY_REQUESTS', message: 'slow' }, status: 429, statusText: '', headers: { 'retry-after': '42' }, config }
    const err = toApiError(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response))
    expect(err.status).toBe(429)
    expect(err.retryAfter).toBe(42)
  })

  it('leaves_retry_after_undefined_when_the_header_is_missing', () => {
    expect(toApiError(axiosFail(429, { code: 'TOO_MANY_REQUESTS' })).retryAfter).toBeUndefined()
  })
})
