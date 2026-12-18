import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button/Button';

interface Props {
  /** Material Symbols icon name. */
  icon: string;
  label: string;
  onClick?: () => void;
  /** Renders a link (e.g. the edit screen) instead of a button. */
  to?: string;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}

const ICON_CLASS = 'material-symbols-outlined text-icon-md';

/** Icon-only row action; always carries an accessible name. */
export const RowActionButton: React.FC<Props> = ({ icon, label, onClick, to, disabled, tone = 'default' }) => {
  const toneClass = tone === 'danger' ? 'text-error hover:bg-error/10' : '';
  if (to) {
    return (
      <Link
        to={to}
        aria-label={label}
        title={label}
        className={`inline-flex rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface ${toneClass}`}
      >
        <span aria-hidden="true" className={ICON_CLASS}>{icon}</span>
      </Link>
    );
  }
  return (
    <Button type="button" variant="icon" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={toneClass}>
      <span aria-hidden="true" className={ICON_CLASS}>{icon}</span>
    </Button>
  );
};

export default RowActionButton;
