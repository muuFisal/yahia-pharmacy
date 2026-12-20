import React, { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/cn'
import { CatalogImage } from './CatalogImage'

interface ProductGalleryProps {
  name: string
  /** Image URLs, main image first (duplicates and empty values are ignored). */
  images: Array<string | null>
  dimmed?: boolean
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ name, images, dimmed }) => {
  const { t } = useTranslation('products')
  const { dir } = useLanguage()
  const urls = [...new Set(images.filter((url): url is string => Boolean(url)))]
  const [active, setActive] = useState(0)
  const thumbs = useRef<Array<HTMLButtonElement | null>>([])
  const index = Math.min(active, Math.max(urls.length - 1, 0))

  const move = (event: React.KeyboardEvent, from: number): void => {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    const targets: Record<string, number> = {
      [forward]: Math.min(from + 1, urls.length - 1),
      [backward]: Math.max(from - 1, 0),
      Home: 0,
      End: urls.length - 1,
    }
    const next = targets[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
    thumbs.current[next]?.focus()
  }

  return (
    <div className="flex flex-col gap-3" aria-label={t('gallery.label')} role="group">
      <div className="aspect-square w-full rounded-3xl overflow-hidden bg-subtle-surface dark:bg-subtle-surface border border-outline-variant/20 flex items-center justify-center">
        <CatalogImage
          testId="gallery-main"
          src={urls[index]}
          alt={name}
          className={cn('w-full h-full object-cover', dimmed && 'opacity-60 grayscale')}
        />
      </div>
      {urls.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, i) => (
            <button
              key={url}
              ref={(el) => {
                thumbs.current[i] = el
              }}
              type="button"
              aria-label={t('gallery.show', { index: i + 1 })}
              aria-pressed={i === index}
              onClick={() => setActive(i)}
              onKeyDown={(event) => move(event, i)}
              className={cn(
                'w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-xl overflow-hidden border-2 transition-colors',
                i === index ? 'border-primary' : 'border-outline-variant/20 hover:border-primary/40',
              )}
            >
              <CatalogImage src={url} alt="" className="w-full h-full object-cover" loading="lazy" iconClassName="text-2xl" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default ProductGallery
