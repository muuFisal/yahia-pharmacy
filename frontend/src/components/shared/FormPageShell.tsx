import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button/Button';
import { Card } from '../ui/Card/Card';
import { Skeleton } from '../ui/Skeleton/Skeleton';

interface FormPageShellProps {
  title: string;
  backTo: string;
  onSubmit: () => void;
  isSubmitting: boolean;
  isLoading?: boolean;
  /** Extra reason to disable Save (e.g. a read-only record). */
  submitDisabled?: boolean;
  /** Load / submit failure message, rendered as an alert above the form. */
  error?: string | null;
  children: React.ReactNode;
}

export const FormPageShell: React.FC<FormPageShellProps> = ({
  title, backTo, onSubmit, isSubmitting, isLoading = false, submitDisabled = false, error, children,
}) => {
  const { t } = useTranslation('common');
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-headline-md text-headline-md text-on-surface">{title}</h1>
        <Link to={backTo} className="text-sm font-semibold text-primary">
          {t('ui.form.back')}
        </Link>
      </div>
      {error && (
        <div role="alert" className="rounded-2xl border border-error/20 bg-error/10 p-4 text-error">
          {error}
        </div>
      )}
      {isLoading ? (
        <Card className="p-6"><Skeleton lines={5} /></Card>
      ) : (
        children
      )}
      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={isSubmitting || isLoading || submitDisabled}>
          {isSubmitting ? t('ui.form.saving') : t('ui.form.save')}
        </Button>
      </div>
    </form>
  );
};

interface FormSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

export const FormSection: React.FC<FormSectionProps> = ({ title, description, children }) => {
  const id = React.useId();
  return (
    <Card className="p-6">
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <div>
          <h2 id={id} className="font-title-md text-on-surface font-semibold">{title}</h2>
          {description && <p className="text-sm text-on-surface-variant">{description}</p>}
        </div>
        {children}
      </section>
    </Card>
  );
};
