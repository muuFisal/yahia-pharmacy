import { useEffect, type FC } from 'react'
import { useLocation } from 'react-router-dom'
import { useBranding } from '@/hooks/useBranding'
import { clearAnalyticsCookies, loadAnalytics, setAnalyticsActive } from '@/lib/analytics'
import { analyticsAllowed, useConsent } from './consent'

/**
 * Mounted once inside the router, for every route. It is the only place that loads analytics:
 * after consent, on storefront routes only. Leaving for the admin area or withdrawing consent
 * switches an already loaded tag off (gtag.js stays in memory but sends nothing).
 */
export const AnalyticsGate: FC = () => {
  const { pathname } = useLocation()
  const { settings } = useBranding()
  const { consent } = useConsent()
  const measurementId = settings?.seo?.googleAnalyticsId
  const allowed = analyticsAllowed({ measurementId, privacy: settings?.privacy, consent, pathname })

  useEffect(() => {
    if (allowed && measurementId) {
      // false when another id is already loaded (settings changed mid-visit): the old tag is switched off.
      setAnalyticsActive(loadAnalytics(measurementId))
    } else {
      setAnalyticsActive(false)
    }
  }, [allowed, measurementId])

  useEffect(() => {
    if (consent === 'denied') clearAnalyticsCookies()
  }, [consent])

  return null
}

export default AnalyticsGate
