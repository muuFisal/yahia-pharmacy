import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton/Skeleton'
import type { StorefrontProductCard } from '../api/catalog.types'
import { ProductCard } from './ProductCard'

const GRID = 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'

export const ProductGrid: React.FC<{ items: StorefrontProductCard[] }> = ({ items }) => (
  <div className={GRID}>
    {items.map((product) => (
      <ProductCard key={product.id} product={product} />
    ))}
  </div>
)

export const ProductGridSkeleton: React.FC = () => (
  <div className={GRID} aria-busy="true" data-testid="catalog-skeleton">
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <Skeleton key={i} className="h-80 rounded-2xl" />
    ))}
  </div>
)

export default ProductGrid
