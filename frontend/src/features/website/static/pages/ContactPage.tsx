import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card/Card';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { useBranding } from '@/hooks/useBranding';
import { useSeo } from '@/lib/seo/useSeo';
import { ContactInfoCard } from '../components/ContactInfoCard';
import { buildContactMessage } from '../../utils/whatsappMessages';

export const ContactPage: React.FC = () => {
  const { t } = useTranslation('static');
  const { open, isAvailable, consultationMessage } = useWhatsApp();
  const { brandName, settings } = useBranding();
  const copy = settings?.contactPage;
  useSeo({ path: '/contact' });
  const [formData, setFormData] = useState({ name: '', phone: '', message: '' });

  // Phase 3 will POST to a contact endpoint; until then the form hands the inquiry to WhatsApp.
  // The form is only cleared once WhatsApp actually opened (a configured number exists).
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    open(buildContactMessage(t, { ...formData, brand: brandName, greeting: settings?.messaging?.contactGreeting }));
    if (isAvailable) setFormData({ name: '', phone: '', message: '' });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 md:py-16">
      <div className="text-center mb-8">
        <h1 className="text-3xl sm:text-4xl font-black text-on-surface mb-3 font-primary">
          {copy?.title ?? t('contact.heading')}
        </h1>
        {copy?.subtitle && (
          <p className="text-sm sm:text-base text-on-surface-variant max-w-xl mx-auto">{copy.subtitle}</p>
        )}
      </div>

      {/* Direct WhatsApp contact card: needs the consultation template; its copy comes from the contact settings. */}
      {consultationMessage && (
      <div className="mb-8 p-6 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-panel-elevated dark:bg-panel-elevated shadow-md flex items-center justify-center shrink-0 border border-primary/10">
            <WhatsAppIcon className="w-7 h-7" />
          </div>
          <div>
            {copy?.whatsappCardTitle && (
              <h3 className="font-bold text-base text-on-surface">{copy.whatsappCardTitle}</h3>
            )}
            {copy?.whatsappCardSubtitle && (
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">{copy.whatsappCardSubtitle}</p>
            )}
          </div>
        </div>

        <Button
          onClick={() => open(consultationMessage)}
          size="md"
          className="bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 gap-2 font-bold shrink-0 w-full sm:w-auto group"
        >
          <WhatsAppIcon className="w-5 h-5" />
          <span>{t('contact.whatsappButton')}</span>
        </Button>
      </div>
      )}

      <ContactInfoCard />

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-on-surface mb-2">
              {t('contact.name')}
            </label>
            <Input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder={t('contact.namePlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-on-surface mb-2">
              {t('contact.phone')}
            </label>
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder={t('contact.phonePlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-on-surface mb-2">
              {t('contact.message')}
            </label>
            <textarea
              required
              rows={4}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              placeholder={t('contact.messagePlaceholder')}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface placeholder:text-on-surface-variant/50 focus:outline-hidden focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
            />
          </div>

          <Button type="submit" className="w-full">
            {t('contact.submit')}
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default ContactPage;
