import React, { useId, useState } from 'react'
import { cn } from '@/lib/cn'
import type { FaqItem } from '../api/content.types'

interface FaqAccordionProps {
  items: FaqItem[]
  /** Open every item (used while a search is active so matches are visible). */
  expandAll?: boolean
}

/** Question list: each header is a native button, so Enter and Space toggle it. */
export const FaqAccordion: React.FC<FaqAccordionProps> = ({ items, expandAll = false }) => {
  const baseId = useId()
  const [openIds, setOpenIds] = useState<ReadonlySet<number>>(new Set())

  const toggle = (id: number) =>
    setOpenIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const open = expandAll || openIds.has(item.id)
        const buttonId = `${baseId}-q-${item.id}`
        const panelId = `${baseId}-a-${item.id}`
        return (
          <li key={item.id} className="overflow-hidden rounded-2xl border border-outline-variant bg-surface">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="flex w-full items-center justify-between gap-4 p-4 text-start text-base font-bold text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <span>{item.question_display}</span>
                <span
                  aria-hidden="true"
                  className={cn('material-symbols-outlined shrink-0 text-primary transition-transform duration-200', open && 'rotate-180')}
                >
                  expand_more
                </span>
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!open}>
              <p className="whitespace-pre-line px-4 pb-4 text-sm leading-7 text-on-surface-variant">{item.answer_display}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default FaqAccordion
