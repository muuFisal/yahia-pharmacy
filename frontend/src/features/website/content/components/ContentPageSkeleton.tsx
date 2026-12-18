import React from 'react'
import { Card } from '@/components/ui/Card/Card'
import { Skeleton } from '@/components/ui/Skeleton/Skeleton'

/** Placeholder shown while a CMS page loads (title bar + a few text lines). */
export const ContentPageSkeleton: React.FC = () => (
  <div className="max-w-3xl mx-auto px-4 py-12 md:py-16" data-testid="content-page-skeleton">
    <Card className="p-6 sm:p-10 space-y-6">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton lines={6} />
    </Card>
  </div>
)

export default ContentPageSkeleton
