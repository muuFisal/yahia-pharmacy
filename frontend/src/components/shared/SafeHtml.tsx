import React, { useMemo } from 'react'
import { sanitizeHtml } from '../../lib/sanitizeHtml'
import { cn } from '../../lib/cn'

interface SafeHtmlProps {
  html: string
  className?: string
}

/** The only place in the app allowed to use dangerouslySetInnerHTML (guarded by a test). */
export const SafeHtml: React.FC<SafeHtmlProps> = ({ html, className }) => {
  const clean = useMemo(() => sanitizeHtml(html), [html])
  return <div className={cn(className)} dangerouslySetInnerHTML={{ __html: clean }} />
}

export default SafeHtml
