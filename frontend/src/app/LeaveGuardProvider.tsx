import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { LeaveGuardContext, type DirtyGetter, type LeaveGuardRegistry } from './leaveGuardContext';

/**
 * Owns the router's single blocker and asks before leaving a page while any registered form is dirty. The same
 * dialog also answers `confirmLeave()` for actions that must ask before they run (logout).
 */
export const LeaveGuardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation('common');
  const getters = useRef(new Set<DirtyGetter>());
  // Set once the admin agreed to discard (through confirmLeave): the pathname whose navigation is not asked again.
  // Scoped to that target only, so another navigation while the action is still in flight cannot consume it.
  const allowTarget = useRef<string | null>(null);
  const [asking, setAsking] = useState<((leave: boolean) => void) | null>(null);

  const registry = useMemo<LeaveGuardRegistry>(
    () => ({
      register: (getter) => {
        getters.current.add(getter);
        return () => {
          getters.current.delete(getter);
        };
      },
      confirmLeave: (target) => {
        if (![...getters.current].some((isDirty) => isDirty())) return Promise.resolve(true);
        return new Promise<boolean>((resolve) => {
          setAsking(() => (leave: boolean) => {
            setAsking(null);
            if (leave) allowTarget.current = target;
            resolve(leave);
          });
        });
      },
    }),
    [],
  );

  // Only a change of page counts: search/hash changes (filters, tabs kept in the query) never prompt.
  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) => {
      if (currentLocation.pathname === nextLocation.pathname) return false;
      if (allowTarget.current !== null && allowTarget.current === nextLocation.pathname) {
        allowTarget.current = null;
        return false;
      }
      return [...getters.current].some((isDirty) => isDirty());
    },
    [],
  );
  const blocker = useBlocker(shouldBlock);

  const open = blocker.state === 'blocked' || asking !== null;
  const stay = () => (asking ? asking(false) : blocker.reset?.());
  const leave = () => (asking ? asking(true) : blocker.proceed?.());

  return (
    <LeaveGuardContext.Provider value={registry}>
      {children}
      <ConfirmModal
        isOpen={open}
        type="warning"
        title={t('leaveGuard.title')}
        message={t('leaveGuard.message')}
        confirmText={t('leaveGuard.confirm')}
        cancelText={t('leaveGuard.cancel')}
        onClose={stay}
        onConfirm={leave}
      />
    </LeaveGuardContext.Provider>
  );
};

export default LeaveGuardProvider;
