import { createContext, useContext } from 'react';
import type { DashboardUser } from '@/types/api';

export interface DashboardContextType {
  isCollapsed: boolean;
  setIsCollapsed: (v: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (v: boolean) => void;
  /** The authenticated admin, always loaded from the server */
  adminProfile: DashboardUser;
  /** Permission strings from the backend (e.g. "dashboard.orders.view") */
  userPermissions: string[];
  /** Role strings from the backend (e.g. "admin") */
  userRoles: string[];
  /** Function to fetch and reload fresh user permissions and profile from backend */
  refreshPermissions: () => Promise<void>;
}

export const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export const useDashboard = () => {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard must be used within DashboardProvider');
  }
  return context;
};
