import React from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { CatalogImage } from './CatalogImage'
import type { StorefrontCategory } from '../api/catalog.types'

export interface CategoryCardProps {
  category: StorefrontCategory
  className?: string
}

/** Circular category tile linking to the category page; the image is the category's own (or a neutral icon). */
export const CategoryCard: React.FC<CategoryCardProps> = ({ category, className }) => (
  <Link
    to={category.path}
    className={cn(
      'group flex flex-col items-center text-center shrink-0 select-none transition-all duration-300 w-28 sm:w-32 md:w-36',
      className,
    )}
  >
    <div
      className={cn(
        'rounded-full p-1 border-2 border-outline-variant/30 group-hover:border-primary group-hover:scale-105 transition-all duration-300 shadow-xs group-hover:shadow-xl group-hover:shadow-primary/20',
        'bg-surface dark:bg-panel w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32',
      )}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-primary/5 relative flex items-center justify-center">
        <CatalogImage
          src={category.image_url}
          alt={category.name_display}
          className="w-full h-full object-cover rounded-full transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
          icon="category"
          iconClassName="text-primary opacity-60"
        />
        <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/10 transition-colors duration-300 rounded-full" />
      </div>
    </div>
    <h3 className="font-bold text-on-surface group-hover:text-primary transition-colors mt-2.5 line-clamp-2 leading-tight text-xs sm:text-sm md:text-base">
      {category.name_display}
    </h3>
  </Link>
)

export default CategoryCard
