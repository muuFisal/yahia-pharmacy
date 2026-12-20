import React, { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button/Button'
import { Modal } from '@/components/ui/Modal/Modal'
import { FiltersPanel, type FiltersPanelProps } from './FiltersPanel'

/** Below `lg` the filters live behind a button and open in a modal sheet. */
export const MobileFiltersDrawer: React.FC<FiltersPanelProps> = (props) => {
  const { t } = useTranslation('products')
  const [open, setOpen] = useState(false)
  const flushRef = useRef<(() => void) | null>(null)
  const close = (): void => {
    flushRef.current?.()
    setOpen(false)
  }
  return (
    <div className="lg:hidden">
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="gap-2">
        <span className="material-symbols-outlined text-icon-md" aria-hidden="true">tune</span>
        {t('filters.openFilters')}
        {props.activeCount > 0 && <span className="px-1.5 rounded-md bg-primary text-on-primary text-2xs">{props.activeCount}</span>}
      </Button>
      <Modal isOpen={open} onClose={close} title={t('filters.title')}>
        <FiltersPanel {...props} flushRef={flushRef} />
        <Button className="w-full mt-5" onClick={close}>
          {t('filters.apply')}
        </Button>
      </Modal>
    </div>
  )
}

export default MobileFiltersDrawer
