/** Public catalog payloads (backend Storefront*Resource). Money is always a string ("125.00"). */

export type DosageForm =
  | 'tablets_capsules'
  | 'syrup_liquid'
  | 'cream_ointment'
  | 'drops_spray'
  | 'devices_supplies'
  | 'supplements'

export type TargetGroup = 'everyone' | 'adults' | 'children' | 'infants' | 'women'

export type ProductSort = 'best_sellers' | 'newest' | 'price_asc' | 'price_desc' | 'discount'

export type ProductBadge = 'discount' | 'best_seller' | 'new'

export interface StorefrontCategory {
  id: number
  slug: string
  name_display: string
  description_display: string | null
  image_url: string | null
  /** Storefront-visible products only. */
  products_count: number
  path: string
}

export interface StorefrontProductCard {
  id: number
  slug: string
  sku: string
  name_display: string
  brand_display: string | null
  image_url: string | null
  price: string
  /** Null unless the product is a real offer (compare-at above price). */
  compare_at_price: string | null
  discount_percent: number | null
  is_offer: boolean
  badge: ProductBadge | null
  in_stock: boolean
  requires_prescription: boolean
  category: { slug: string; name_display: string }
  path: string
}

export interface EnumOption<T extends string> {
  value: T
  label: string
}

export interface StorefrontProduct extends StorefrontProductCard {
  description_display: string | null
  active_ingredient_display: string | null
  dosage_form: EnumOption<DosageForm>
  target_group: EnumOption<TargetGroup>
  gallery: Array<{ id: number; url: string | null }>
  related: StorefrontProductCard[]
}

/** `GET /storefront/catalog/facets[?category=slug]`: only options at least one visible product has (in that category). */
export interface CatalogFacets {
  price: { min: string | null; max: string | null }
  dosage_forms: DosageForm[]
  target_groups: TargetGroup[]
  prescription: Array<'otc' | 'rx'>
  offers: boolean
}

export interface ProductListQuery {
  category?: string
  dosageForms: DosageForm[]
  targetGroups: TargetGroup[]
  prescription?: 'otc' | 'rx'
  offers: boolean
  minPrice?: string
  maxPrice?: string
  search?: string
  sort: ProductSort
  page: number
  perPage: number
}
