import { beforeEach, describe, expect, it, vi } from 'vitest'
import { faqsApi, isTruncated } from './faqs.api'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/api')>()
  return { ...original, apiClient: { get: getMock } }
})

/** A fake FAQ listing of `total` rows ordered by id, paged like the backend. */
function backendWith(total: number) {
  getMock.mockImplementation((url: string, config?: { params?: { page: number; per_page: number } }) => {
    if (!config?.params) throw new Error(`unexpected request ${url}`)
    const { page, per_page } = config.params
    const start = (page - 1) * per_page
    const ids = Array.from({ length: Math.max(0, Math.min(per_page, total - start)) }, (_, i) => start + i + 1)
    return Promise.resolve({
      data: {
        success: true,
        message: '',
        data: ids.map((id) => ({ id })),
        pagination: { total, per_page, current_page: page, last_page: Math.max(1, Math.ceil(total / per_page)) },
      },
    })
  })
}

describe('faqsApi.list with a category filter', () => {
  beforeEach(() => {
    getMock.mockReset()
  })

  it('loads a category under the cap whole, one request per page of 100', async () => {
    backendWith(250)
    const result = await faqsApi.list({ status: 'active', category: '3', page: 1, per_page: 15 })
    expect(getMock).toHaveBeenCalledTimes(3)
    expect(result.items).toHaveLength(250)
    expect(isTruncated(result.pagination)).toBe(false)
  })

  it('an over-cap category reuses the first response for its first page instead of requesting page 1 again', async () => {
    backendWith(620)
    const result = await faqsApi.list({ status: 'active', category: '3', page: 1, per_page: 15 })
    expect(getMock).toHaveBeenCalledTimes(1)
    expect(result.items.map((faq) => faq.id)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1))
    expect(result.pagination).toEqual({ total: 620, per_page: 15, current_page: 1, last_page: 42 })
    expect(isTruncated(result.pagination)).toBe(true)
  })

  it('later pages of an over-cap category are plain pages', async () => {
    backendWith(620)
    const result = await faqsApi.list({ status: 'active', category: '3', page: 2, per_page: 15 })
    expect(getMock).toHaveBeenCalledTimes(1)
    expect(result.items[0].id).toBe(16)
  })
})
