import { createContext } from 'react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

/** An optional button on the toast (e.g. "View orders"); the toast closes after it runs. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastContextType {
  showToast: (message: string, type?: ToastType, action?: ToastAction) => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);
