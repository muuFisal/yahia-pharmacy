import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Card } from '@/components/ui/Card/Card';
import { Skeleton } from '@/components/ui/Skeleton/Skeleton';

interface SettingsFormShellProps {
  onSubmit: () => void;
  isSubmitting: boolean;
  isLoading: boolean;
  canUpdate: boolean;
  error: string | null;
  children: React.ReactNode;
}

/** One settings tab body: alert, sections, and a Save button only for admins who may update. */
export const SettingsFormShell: React.FC<SettingsFormShellProps> = ({
  onSubmit, isSubmitting, isLoading, canUpdate, error, children,
}) => {
  const { t } = useTranslation(['common', 'dashboard']);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (canUpdate) onSubmit();
      }}
      className="flex flex-col gap-6"
    >
      {error && (
        <div role="alert" className="rounded-2xl border border-error/20 bg-error/10 p-4 text-error">
          {error}
        </div>
      )}
      {!canUpdate && !isLoading && (
        <p className="rounded-2xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
          {t('dashboard:settings.readOnly')}
        </p>
      )}
      {isLoading ? (
        <Card className="p-6"><Skeleton lines={6} /></Card>
      ) : (
        <fieldset disabled={!canUpdate || isSubmitting} className="flex min-w-0 flex-col gap-6">
          {children}
        </fieldset>
      )}
      {canUpdate && (
        <div className="flex justify-end gap-3">
          <Button type="submit" disabled={isSubmitting || isLoading}>
            {isSubmitting ? t('common:ui.form.saving') : t('common:ui.form.save')}
          </Button>
        </div>
      )}
    </form>
  );
};
