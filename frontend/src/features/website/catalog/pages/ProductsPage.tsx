import React from 'react'
import { useTranslation } from 'react-i18next'
import { Breadcrumb } from '@/components/ui/Breadcrumb/Breadcrumb'
import { Button } from '@/components/ui/Button/Button'
import { Container } from '@/components/ui/Container/Container'
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon'
import { useWhatsApp } from '@/hooks/useWhatsApp'
import { useSeo } from '@/lib/seo/useSeo'
import { buildPrescriptionMessage } from '../../utils/whatsappMessages'
import { CatalogBrowser } from '../components/CatalogBrowser'

/** `/products`: the whole catalog with server-side filters, sort and load more (state lives in the URL). */
export const ProductsPage: React.FC = () => {
  const { t } = useTranslation('products')
  const { open } = useWhatsApp()
  useSeo({ path: '/products' })

  return (
    <div className="min-h-screen py-6 md:py-10 bg-background text-on-surface">
      <Container className="max-w-[1400px]">
        <Breadcrumb items={[{ label: t('common:nav.home'), path: '/' }, { label: t('title') }]} />
        <div className="mb-6 text-start flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-primary text-on-surface mb-2">{t('title')}</h1>
            <p className="text-xs sm:text-sm text-on-surface-variant max-w-2xl leading-relaxed">{t('subtitle')}</p>
          </div>
          <Button
            size="sm"
            onClick={() => open(buildPrescriptionMessage(t))}
            className="bg-primary hover:bg-primary-container text-white shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 gap-2 text-xs font-bold shrink-0 transition-all duration-300 group"
          >
            <WhatsAppIcon className="w-4 h-4" />
            <span>{t('prescriptionCta')}</span>
          </Button>
        </div>
        <CatalogBrowser />
      </Container>
    </div>
  )
}

export default ProductsPage
