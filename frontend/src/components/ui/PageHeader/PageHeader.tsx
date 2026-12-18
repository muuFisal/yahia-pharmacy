import React from 'react';
import { cn } from '../../../lib/cn';

interface PageHeaderProps {
  /** Material Symbols icon name. */
  icon: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ icon, title, subtitle, actions, className }) => (
  <header className={cn('flex flex-wrap items-center justify-between gap-4 mb-6', className)}>
    <div className="flex items-center gap-4 min-w-0">
      <div className="w-12 h-12 shrink-0 rounded-2xl bg-primary-container/20 flex items-center justify-center">
        <span aria-hidden="true" className="material-symbols-outlined text-primary text-2xl">
          {icon}
        </span>
      </div>
      <div className="min-w-0">
        <h1 className="font-headline-md text-headline-md text-on-surface truncate">{title}</h1>
        {subtitle && <p className="font-body-md text-body-md text-on-surface-variant">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex items-center gap-3">{actions}</div>}
  </header>
);
export default PageHeader;
