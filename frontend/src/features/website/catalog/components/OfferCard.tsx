import React from 'react'
import { cn } from '@/lib/cn'
import { ProductCard, type ProductCardProps } from './ProductCard'

/** A product card sized for the offers carousel. */
export const OfferCard: React.FC<ProductCardProps> = ({ className, ...props }) => (
  <ProductCard className={cn('shrink-0 w-[265px] sm:w-[285px] md:w-[305px]', className)} {...props} />
)

export default OfferCard
