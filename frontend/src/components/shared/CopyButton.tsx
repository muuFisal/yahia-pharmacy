import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/useToast';

interface CopyButtonProps {
  text: string;
  toastMessage?: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  iconSize?: number;
  variant?: 'inline' | 'button' | 'icon';
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  toastMessage,
  label,
  copiedLabel,
  className = '',
  iconSize = 14,
  variant = 'inline',
}) => {
  const { showToast } = useToast();
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) return;

    navigator.clipboard.writeText(text);
    if (toastMessage) {
      showToast(toastMessage, 'success');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={`w-8 h-8 rounded-lg border transition-all duration-200 flex items-center justify-center active:scale-95 ${
          copied
            ? 'border-success-accent/40 bg-success-accent/10 text-success dark:text-success'
            : 'border-divider dark:border-divider text-on-surface-variant hover:bg-muted-surface dark:hover:bg-muted-surface hover:text-primary'
        } ${className}`}
        aria-label={copied ? t('common:copied') : t('common:a11y.copy')}
      >
        <span
          className="material-symbols-outlined transition-transform duration-200"
          style={{ fontSize: `${iconSize}px` }}
        >
          {copied ? 'check' : 'content_copy'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`transition-all duration-200 flex items-center gap-1.5 select-none active:scale-95 ${
        copied
          ? 'text-success dark:text-success font-bold'
          : 'text-on-surface-variant hover:text-primary font-semibold'
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined transition-all duration-200 ${
          copied ? 'text-success-accent scale-110 font-bold' : ''
        }`}
        style={{ fontSize: `${iconSize}px` }}
      >
        {copied ? 'check' : 'content_copy'}
      </span>
      {label && <span>{copied ? (copiedLabel ?? t('common:copied')) : label}</span>}
    </button>
  );
};

export default CopyButton;
