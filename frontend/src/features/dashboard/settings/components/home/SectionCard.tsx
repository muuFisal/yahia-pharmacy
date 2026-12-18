import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/Card/Card';
import { Switch } from '@/components/ui/Switch/Switch';
import { cn } from '@/lib/cn';

interface SectionCardProps {
  title: string;
  description: string;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  defaultOpen?: boolean;
  /** Opens the card when the server rejected one of its fields. */
  hasError?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}

/** Collapsible home section with its storefront `visible` switch. */
export const SectionCard: React.FC<SectionCardProps> = ({
  title, description, visible, onVisibleChange, defaultOpen = false, hasError = false, disabled = false, children,
}) => {
  const { t } = useTranslation('dashboard');
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = React.useId();
  const [seenError, setSeenError] = useState(hasError);
  if (hasError !== seenError) {
    setSeenError(hasError);
    if (hasError) setOpen(true);
  }

  return (
    <Card className="p-6">
      <section aria-label={title} className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-3 text-start"
          >
            <span aria-hidden="true" className={cn('material-symbols-outlined transition-transform', open && 'rotate-180')}>expand_more</span>
            <span className="flex min-w-0 flex-col">
              <span className="font-title-md font-semibold text-on-surface">{title}</span>
              <span className="text-sm text-on-surface-variant">{description}</span>
            </span>
          </button>
          <Switch standalone checked={visible} disabled={disabled} onChange={onVisibleChange}
            ariaLabel={`${t('settings.home.visible')}: ${title}`} />
        </div>
        {open && <div id={bodyId} className="flex flex-col gap-4">{children}</div>}
      </section>
    </Card>
  );
};
