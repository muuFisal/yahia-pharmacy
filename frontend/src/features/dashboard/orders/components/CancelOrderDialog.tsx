import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { Modal } from '@/components/ui/Modal/Modal';

export const MAX_CANCEL_REASON = 500;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Resolves to an error message to show in the dialog, or null when the order was cancelled. */
  onSubmit: (reason: string) => Promise<string | null>;
}

/** Cancelling needs a written reason (required, max 500). */
export const CancelOrderDialog: React.FC<Props> = ({ isOpen, onClose, onSubmit }) => {
  const { t } = useTranslation('dashboard');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (): void => {
    if (busy) return;
    setReason('');
    setFieldError(null);
    setServerError(null);
    onClose();
  };

  const submit = async (): Promise<void> => {
    const trimmed = reason.trim();
    if (trimmed === '') return setFieldError(t('orders.cancel.reasonRequired'));
    if (trimmed.length > MAX_CANCEL_REASON) return setFieldError(t('orders.cancel.reasonTooLong'));
    setFieldError(null);
    setServerError(null);
    setBusy(true);
    const message = await onSubmit(trimmed);
    setBusy(false);
    if (message === null) {
      setReason('');
      onClose();
    } else {
      setServerError(message);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={t('orders.cancel.title')} className="max-w-md">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-on-surface-variant">{t('orders.cancel.message')}</p>
        <Input
          label={t('orders.cancel.reason')}
          textarea
          rows={3}
          value={reason}
          error={fieldError ?? undefined}
          onChange={(e) => {
            setReason(e.target.value);
            setFieldError(null);
          }}
        />
        {serverError && <p role="alert" className="text-sm text-error">{serverError}</p>}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={close} disabled={busy}>{t('orders.cancel.back')}</Button>
          <Button type="button" className="flex-1 bg-error text-white hover:bg-error/90" onClick={() => void submit()} isLoading={busy}>
            {t('orders.cancel.confirm')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default CancelOrderDialog;
