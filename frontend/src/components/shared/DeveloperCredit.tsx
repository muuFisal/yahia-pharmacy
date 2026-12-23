import React from 'react'
import { useTranslation } from 'react-i18next'
import { DEVELOPER } from '../../config/developer'
import { cn } from '../../lib/cn'

/** "Designed & built by" pill linking to the developer's website (storefront footer, dashboard and sign-in). */
export const DeveloperCredit: React.FC<{ className?: string }> = ({ className }) => {
  const { t } = useTranslation('common')

  return (
    <a
      href={DEVELOPER.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3 py-1 text-xs text-on-surface-variant transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary print:hidden',
        className,
      )}
    >
      <span>{t('footer.craftedBy')}</span>
      <span className="developer-credit-dot" aria-hidden="true" />
      <span className="developer-credit-name font-bold">{t('footer.developerName')}</span>
    </a>
  )
}

export default DeveloperCredit
