import React from 'react'
import { useTranslation } from 'react-i18next'

interface FaqSearchProps {
  value: string
  onChange: (value: string) => void
}

/** Search box of the FAQ page. Debouncing lives in the page, this stays a controlled input. */
export const FaqSearch: React.FC<FaqSearchProps> = ({ value, onChange }) => {
  const { t } = useTranslation('content')
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="material-symbols-outlined pointer-events-none absolute inset-y-0 start-4 flex items-center text-on-surface-variant"
      >
        search
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('faq.searchLabel')}
        placeholder={t('faq.searchPlaceholder')}
        className="w-full rounded-2xl border border-outline-variant bg-surface py-3.5 pe-12 ps-12 text-sm text-on-surface placeholder:text-on-surface-variant outline-hidden transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {value !== '' && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('faq.clearSearch')}
          className="absolute inset-y-0 end-3 my-auto flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-icon-md">close</span>
        </button>
      )}
    </div>
  )
}

export default FaqSearch
