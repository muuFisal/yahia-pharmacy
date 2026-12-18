import React from 'react';
import { useTranslation } from 'react-i18next';
import { useBranding } from '@/hooks/useBranding';
import { buildSnippet } from '../lib/seoPreview';

interface Props {
  pageTitle: string;
  metaTitle: string;
  metaDescription: string;
  contentHtml: string;
  path: string;
  dir: 'rtl' | 'ltr';
  /** Template of the previewed locale; falls back to the resolved public template. */
  localeTemplate?: string;
}

/** Google-style result card built with the same rules as the server-rendered head. */
export const PageSeoPreview: React.FC<Props> = ({ pageTitle, metaTitle, metaDescription, contentHtml, path, dir, localeTemplate }) => {
  const { t } = useTranslation('dashboard');
  const { settings } = useBranding();
  const snippet = buildSnippet({
    title: pageTitle, metaTitle, metaDescription, contentHtml,
    titleTemplate: localeTemplate || settings?.seo?.titleTemplate,
    origin: window.location.origin,
    path,
  });

  return (
    <div className="flex flex-col gap-2" data-testid="seo-preview">
      <span className="font-label-md text-label-md text-on-surface-variant">{t('content.pages.seo.previewLabel')}</span>
      <div dir={dir} className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
        <p dir="ltr" className="truncate text-xs text-on-surface-variant">{snippet.url}</p>
        <p className="mt-1 truncate text-lg font-semibold text-primary">{snippet.title || t('content.pages.seo.noTitle')}</p>
        <p className="mt-1 line-clamp-2 text-sm text-on-surface-variant">{snippet.description || t('content.pages.seo.noDescription')}</p>
      </div>
    </div>
  );
};

export default PageSeoPreview;
