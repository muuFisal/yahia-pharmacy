import React, { useId } from 'react';
import { cn } from '../../../lib/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  standalone?: boolean;
  /** Accessible name of the bare switch (needed when `standalone` renders no visible label). */
  ariaLabel?: string;
  /** Validation message rendered under the switch (non-standalone only). */
  error?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
  standalone = false,
  ariaLabel,
  error,
}) => {
  const errorId = useId();
  const handleToggle = () => {
    if (disabled) return;
    onChange(!checked);
  };

  const switchButton = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      disabled={disabled}
      onClick={handleToggle}
      className={cn(
        'w-12 h-7 rounded-full transition-colors duration-300 relative focus:outline-hidden shrink-0',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        checked ? 'bg-primary' : 'bg-switch-track dark:bg-switch-track',
        standalone && className
      )}
    >
      <span
        className={cn(
          // physical on purpose: same side in ar/en (thumb always travels left to right)
          'absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform duration-300 shadow-xs',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );

  if (standalone) {
    return switchButton;
  }

  const row = (
    <div
      className={cn(
        'flex items-center justify-between p-4 rounded-2xl bg-wash-surface dark:bg-wash-surface border border-outline-variant/10 transition-all duration-300',
        disabled && 'opacity-50 pointer-events-none',
        className
      )}
    >
      {(label || description) && (
        <div className="flex flex-col text-start">
          {label && (
            <label className="text-xs font-bold text-on-surface block select-none cursor-pointer" onClick={handleToggle}>
              {label}
            </label>
          )}
          {description && (
            <span className="text-3xs text-on-surface-variant mt-0.5 font-medium select-none">
              {description}
            </span>
          )}
        </div>
      )}

      {switchButton}
    </div>
  );

  if (!error) return row;

  return (
    <div className="flex flex-col gap-1.5">
      {row}
      <p id={errorId} role="alert" className="text-caption font-caption text-error">
        {error}
      </p>
    </div>
  );
};

export default Switch;
