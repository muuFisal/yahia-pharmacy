import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useBranding } from '@/hooks/useBranding'

const ROBOTS = 'meta[name="robots"]'

/**
 * Head of every admin screen: "<dashboard title> | <brand>" and `noindex`. On unmount only the
 * robots tag is removed (the next storefront page writes its own title).
 */
export function useAdminHead(): void {
  const { t } = useTranslation('dashboard')
  const { brandName } = useBranding()
  // `t` changes with the language, so the title (the only dependency) already follows a language switch.
  const title = `${t('title')} | ${brandName}`

  useEffect(() => {
    document.title = title
  }, [title])

  useEffect(() => {
    let robots = document.head.querySelector<HTMLMetaElement>(ROBOTS)
    if (!robots) {
      robots = document.createElement('meta')
      robots.setAttribute('name', 'robots')
      document.head.appendChild(robots)
    }
    robots.setAttribute('content', 'noindex')
    return () => document.head.querySelector(ROBOTS)?.remove()
  }, [])
}

export default useAdminHead
