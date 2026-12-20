import React from 'react'
import { Container } from '@/components/ui/Container/Container'
import { Skeleton } from '@/components/ui/Skeleton/Skeleton'

/** Placeholder while a home catalog section loads; it keeps the layout from jumping. */
export const CatalogSectionSkeleton: React.FC = () => (
  <section className="py-10 md:py-16" data-testid="catalog-section-skeleton" aria-busy="true">
    <Container>
      <Skeleton className="h-8 w-1/3 mb-8" />
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-64 w-[265px] shrink-0 rounded-2xl" />
        ))}
      </div>
    </Container>
  </section>
)

export default CatalogSectionSkeleton
