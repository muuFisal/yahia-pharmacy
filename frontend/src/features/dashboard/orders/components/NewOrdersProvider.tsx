import React, { useMemo } from 'react';
import { PERMISSIONS } from '@/config/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { NewOrdersContext } from '../context/NewOrdersContext';
import { useNewOrdersPoller } from '../hooks/useNewOrdersPoller';

/** Mounts the new-order poller once for the whole dashboard and shares the count with the sidebar badge. */
export const NewOrdersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hasPermission } = usePermissions();
  const { count, arrivals } = useNewOrdersPoller(hasPermission(PERMISSIONS.ORDERS.LIST));
  const value = useMemo(() => ({ count, arrivals }), [count, arrivals]);
  return <NewOrdersContext.Provider value={value}>{children}</NewOrdersContext.Provider>;
};

export default NewOrdersProvider;
