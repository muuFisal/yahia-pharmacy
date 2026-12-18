import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card/Card';
import { ContactLine } from '@/components/shared/ContactLine';
import { useBranding } from '@/hooks/useBranding';
import { safeExternalUrl } from '@/lib/safeUrl';

/** Phones, e-mail, address and working hours from the contact settings; renders nothing when none are set. */
export const ContactInfoCard: React.FC = () => {
  const { t } = useTranslation('static');
  const { settings } = useBranding();
  const phones = settings?.contactPhones ?? [];
  const hasAny = phones.length > 0 || settings?.contactEmail || settings?.address || settings?.workingHours;
  if (!hasAny) return null;

  return (
    <Card className="mb-8 p-6">
      <h2 className="mb-4 text-base font-bold text-on-surface">{t('contact.infoTitle')}</h2>
      <div className="flex flex-col gap-3">
        {phones.map((phone) => (
          <ContactLine key={phone} icon="phone" text={phone} href={`tel:${phone}`} external={false} />
        ))}
        {settings?.contactEmail && (
          <ContactLine icon="mail" text={settings.contactEmail} href={`mailto:${settings.contactEmail}`} external={false} />
        )}
        {settings?.address && (
          <ContactLine icon="location_on" text={settings.address} href={safeExternalUrl(settings.mapUrl)} />
        )}
        {settings?.workingHours && <ContactLine icon="schedule" text={settings.workingHours} />}
      </div>
    </Card>
  );
};

export default ContactInfoCard;
