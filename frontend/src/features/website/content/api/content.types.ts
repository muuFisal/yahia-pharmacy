/** Public shapes of the storefront content endpoints (mirror the backend resources exactly). */

/** `GET /v1/storefront/pages` item. */
export interface PageLink {
  slug: string
  title_display: string
  path: string
}

/** `GET /v1/storefront/pages/{slug}`. `content_display` is sanitized HTML. */
export interface ContentPageData {
  slug: string
  title_display: string
  content_display: string
  meta_title_display: string | null
  meta_description_display: string | null
  og_image_url: string | null
  path: string
  updated_at: string | null
}

export interface FaqItem {
  id: number
  question_display: string
  answer_display: string
}

/** `GET /v1/storefront/faqs` item. `id: null` is the uncategorized group (always last). */
export interface FaqGroup {
  id: number | null
  name_display: string | null
  faqs: FaqItem[]
}
