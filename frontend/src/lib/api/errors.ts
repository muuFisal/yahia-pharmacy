/**
 * Normalised API error. Every failed request is converted to this shape so screens
 * branch on `status` / `code` and read per-field messages without touching axios.
 */
export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string[]>
  /** Seconds to wait before retrying, from the Retry-After header of a 429. */
  retryAfter?: number

  constructor(message: string, status: number, code: string, fields: Record<string, string[]> = {}, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
    this.retryAfter = retryAfter
  }

  /** First validation message for a field, if the backend sent one. */
  getFieldError(name: string): string | undefined {
    return this.fields[name]?.[0]
  }
}

interface ErrorBody {
  code?: unknown
  message?: unknown
  errors?: unknown
}

interface ResponseLike {
  status?: unknown
  data?: unknown
  headers?: unknown
}

/** Retry-After in whole seconds (the backend sends the delta-seconds form), if present and positive. */
function readRetryAfter(headers: unknown): number | undefined {
  const raw = asRecord(headers)?.['retry-after']
  const seconds = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number.parseInt(raw, 10) : NaN
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function readFields(raw: unknown): Record<string, string[]> {
  const record = asRecord(raw)
  if (!record) return {}
  const fields: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(record)) {
    if (Array.isArray(value)) fields[key] = value.filter((v): v is string => typeof v === 'string')
  }
  return fields
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  const record = asRecord(error)
  const message = typeof record?.message === 'string' ? record.message : 'Unknown error'
  const response = asRecord(record?.response) as ResponseLike | null

  if (!response) {
    // Axios error without a response (offline, DNS, timeout, CORS) or a non-API throw.
    const isTransport = record !== null && 'isAxiosError' in record
    return new ApiError(message, 0, isTransport ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR')
  }

  const status = typeof response.status === 'number' ? response.status : 0
  const body = asRecord(response.data) as ErrorBody | null
  const code =
    typeof body?.code === 'string' ? body.code : status > 0 ? `HTTP_${status}` : 'UNKNOWN_ERROR'
  const text = typeof body?.message === 'string' && body.message !== '' ? body.message : message

  return new ApiError(text, status, code, readFields(body?.errors), readRetryAfter(response.headers))
}
