import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  lines?: number;
}

/** Loading placeholder. Announced once as a busy status region, shapes are decorative. */
export const Skeleton: React.FC<SkeletonProps> = ({ lines = 1, className, ...props }) => {
  const { t } = useTranslation('common');
  return (
    <div role="status" aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-2" {...props}>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={cn('h-4 w-full animate-pulse rounded-lg bg-surface-variant', className)}
        />
      ))}
    </div>
  );
};
export default Skeleton;
