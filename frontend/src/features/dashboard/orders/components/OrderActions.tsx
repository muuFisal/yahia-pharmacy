import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { PERMISSIONS, type PermissionKey } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import type { OrderStatusValue } from '../api/orders.types';
import { CancelOrderDialog } from './CancelOrderDialog';

export type TransitionAction = 'confirm' | 'deliver' | 'cancel';

interface Props {
  allowedTransitions: OrderStatusValue[];
  /** Runs the transition. Resolves to an error message, or null on success. */
  onRun: (action: TransitionAction, reason?: string) => Promise<string | null>;
  /** True while an edit is unsaved: a transition would silently drop it. */
  disabled?: boolean;
}

const ACTION_OF: Partial<Record<OrderStatusValue, { action: TransitionAction; permission: PermissionKey }>> = {
  confirmed: { action: 'confirm', permission: PERMISSIONS.ORDERS.CONFIRM },
  delivered: { action: 'deliver', permission: PERMISSIONS.ORDERS.DELIVER },
  cancelled: { action: 'cancel', permission: PERMISSIONS.ORDERS.CANCEL },
};

/** One button per transition the status machine allows and the admin may perform; each is confirmed first. */
export const OrderActions: React.FC<Props> = ({ allowedTransitions, onRun, disabled = false }) => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  const [pending, setPending] = useState<TransitionAction | null>(null);
  const [busy, setBusy] = useState(false);

  const available = allowedTransitions.flatMap((status) => {
    const entry = ACTION_OF[status];
    return entry && hasPermission(entry.permission) ? [entry.action] : [];
  });
  if (available.length === 0) return null;

  const run = async (action: TransitionAction): Promise<void> => {
    setBusy(true);
    const message = await onRun(action);
    setBusy(false);
    // The page shows the failure in its alert banner; the modal closes either way.
    void message;
    setPending(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {available.map((action) => (
        <Button
          key={action}
          type="button"
          variant={action === 'cancel' ? 'outline' : 'primary'}
          disabled={disabled}
          className={action === 'cancel' ? 'border-error text-error' : undefined}
          onClick={() => setPending(action)}
        >
          {t(`orders.actions.${action}`)}
        </Button>
      ))}
      {disabled && <span className="text-xs text-on-surface-variant">{t('orders.actions.saveFirst')}</span>}
      {(['confirm', 'deliver'] as const).map((action) => (
        <ConfirmModal
          key={action}
          isOpen={pending === action}
          onClose={() => !busy && setPending(null)}
          onConfirm={() => void run(action)}
          title={t(`orders.actions.${action}Title`)}
          message={t(`orders.actions.${action}Message`)}
          confirmText={t(`orders.actions.${action}`)}
          type={action === 'confirm' ? 'info' : 'success'}
          isLoading={busy}
        />
      ))}
      <CancelOrderDialog
        isOpen={pending === 'cancel'}
        onClose={() => setPending(null)}
        onSubmit={(reason) => onRun('cancel', reason)}
      />
    </div>
  );
};

export default OrderActions;
