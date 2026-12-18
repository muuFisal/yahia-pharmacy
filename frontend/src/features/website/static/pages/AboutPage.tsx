import React, { useCallback } from 'react';
import { AboutUsSection } from '../../components/sections/AboutUsSection';
import { TrustFeatures } from '../../components/sections/TrustFeatures';
import { PrescriptionBanner } from '../../components/sections/PrescriptionBanner';
import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo/useSeo';
import { contentApi } from '../../content/api/content.api';
import { useContentResource } from '../../content/hooks/useContentResource';
import { pageSeoOptions } from '../../content/lib/pageSeo';
import { ContentPageView } from '../../content/components/ContentPageView';

const ABOUT_SLUG = 'about';

export const AboutPage: React.FC = () => {
  const { i18n } = useTranslation();
  const language = i18n.language;
  const load = useCallback((signal: AbortSignal) => contentApi.page(ABOUT_SLUG, signal, language), [language]);
  const resource = useContentResource(load);
  const page = resource.status === 'ready' ? resource.data : undefined;

  // Page meta comes from the CMS "about" page; without it the settings fallbacks apply.
  useSeo({ path: '/about', ...pageSeoOptions(page) });

  return (
    <div className="py-4 space-y-6">
      <AboutUsSection />
      {page && page.content_display.trim() !== '' && <ContentPageView page={page} showTitle={false} />}
      <TrustFeatures />
      <PrescriptionBanner />
    </div>
  );
};

export default AboutPage;
