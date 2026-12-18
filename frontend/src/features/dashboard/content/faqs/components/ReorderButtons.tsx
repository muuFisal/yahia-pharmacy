import React from 'react';
import { useTranslation } from 'react-i18next';
import { RowActionButton } from '@/components/shared/RowActionButton';

interface Props {
  index: number;
  count: number;
  disabled: boolean;
  onMove: (index: number, offset: -1 | 1) => void;
}

/** Accessible up/down pair; each end of the list disables its edge button. */
export const ReorderButtons: React.FC<Props> = ({ index, count, disabled, onMove }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="flex items-center gap-1">
      <RowActionButton icon="arrow_upward" label={t('content.reorder.up')} disabled={disabled || index === 0} onClick={() => onMove(index, -1)} />
      <RowActionButton icon="arrow_downward" label={t('content.reorder.down')} disabled={disabled || index === count - 1} onClick={() => onMove(index, 1)} />
    </div>
  );
};

export default ReorderButtons;
