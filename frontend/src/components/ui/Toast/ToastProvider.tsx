import React, { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';
import { ToastContext, type ToastAction, type ToastType } from './ToastContext';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

const TOAST_ICONS: Record<ToastType, string> = {
  success: 'check_circle',
  error: 'error',
  info: 'info',
  warning: 'warning',
};

const TOAST_STYLES: Record<ToastType, string> = {
  success: 'bg-success-solid text-white',
  error: 'bg-error text-on-error',
  info: 'bg-primary text-on-primary',
  warning: 'bg-warning-accent text-white',
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'success', action?: ToastAction) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev, { id, message, type, action }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast container — physical on purpose: same side in ar/en: horizontally centered, translate pair stays physical */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col-reverse gap-2 items-center pointer-events-none">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

const ToastItem: React.FC<{ toast: Toast; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    // Trigger enter animation
    requestAnimationFrame(() => setIsVisible(true));

    // Auto-dismiss after 3s (8s when the toast carries an action the admin may want to click)
    const timer = setTimeout(() => {
      setIsLeaving(true);
      setTimeout(() => onRemove(toast.id), 300);
    }, toast.action ? 8000 : 3000);

    return () => clearTimeout(timer);
  }, [toast.id, toast.action, onRemove]);

  const { t } = useTranslation();
  const isError = toast.type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl min-w-[280px] max-w-[420px] transition-all duration-300 ease-out',
        TOAST_STYLES[toast.type],
        isVisible && !isLeaving
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-4 scale-95'
      )}
    >
      <span aria-hidden="true" className="material-symbols-outlined text-icon-lg shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>
        {TOAST_ICONS[toast.type]}
      </span>
      <span className="font-label-md text-sm flex-1">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            setIsLeaving(true);
            setTimeout(() => onRemove(toast.id), 300);
          }}
          className="shrink-0 rounded-lg bg-white/20 px-3 py-1 text-xs font-bold hover:bg-white/30 transition-colors"
        >
          {toast.action.label}
        </button>
      )}
      <button
        onClick={() => {
          setIsLeaving(true);
          setTimeout(() => onRemove(toast.id), 300);
        }}
        aria-label={t('common:a11y.close')}
        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-icon-sm">close</span>
      </button>
    </div>
  );
};

export default ToastProvider;
