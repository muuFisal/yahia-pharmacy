import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  /** Id of an element inside `children` that names the dialog, for callers that render their own heading (empty `title`). */
  labelledBy?: string;
  /** Id of an element inside `children` that describes the dialog. */
  describedBy?: string;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const focusableIn = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]'));

/**
 * The shared modal dialog: `role="dialog"` + `aria-modal`, named by its title (or `labelledBy`), Escape
 * closes it, Tab / Shift+Tab stay inside it, focus moves in on open and returns to the opener on close,
 * and the page behind it does not scroll.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  className,
  labelledBy,
  describedBy,
}) => {
  const { t } = useTranslation('common');
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Scroll lock: restore whatever the body had before (not a hardcoded value), so stacked or
  // sequential dialogs never leave the page locked or unlock a page another owner locked.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  // Focus in on open, back to the opener on close.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => {
      if (opener && opener.isConnected) opener.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;
    const items = focusableIn(panelRef.current);
    if (items.length === 0) {
      event.preventDefault();
      panelRef.current.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panelRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" onKeyDown={handleKeyDown}>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
      />
      {/* Content box */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn(
          'relative bg-surface-container-lowest dark:bg-panel text-on-surface rounded-[32px] p-8 max-w-md w-full shadow-2xl scale-100 opacity-100 transition-all duration-300 z-10 border border-modal-border dark:border-modal-border max-h-[90vh] flex flex-col outline-none',
          className
        )}
      >
        {/* Close Button Top-End corner */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('a11y.close')}
          className="absolute top-6 end-6 w-8 h-8 rounded-full bg-muted-surface dark:bg-muted-surface hover:bg-muted-surface-hover dark:hover:bg-muted-surface-hover flex items-center justify-center transition-all duration-200 text-on-surface-variant hover:text-on-surface z-20 active:scale-90"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">close</span>
        </button>

        {title && (
          <h3 id={titleId} className="font-headline-xl text-headline-xl mb-6 pe-8 text-on-surface shrink-0">
            {title}
          </h3>
        )}

        <div className="mt-2 overflow-y-auto pe-1 rtl:ps-1 grow min-h-0">{children}</div>
      </div>
    </div>
  );
};
export default Modal;
