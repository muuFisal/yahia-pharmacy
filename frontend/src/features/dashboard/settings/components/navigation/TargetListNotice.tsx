import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import type { TargetList } from '../../hooks/useMenuTargets';

interface TargetListNoticeProps {
  list: TargetList;
  /** Which list (`pages` or `categories`): picks the wording. */
  kind: 'pages' | 'categories';
}

/** Why a target list is not offered as a select: no permission, a failed load (with retry), or an incomplete list. */
export const TargetListNotice: React.FC<TargetListNoticeProps> = ({ list, kind }) => {
  const { t } = useTranslation('dashboard');
  if (list.status === 'failed') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-error">
        <span>{t(`settings.navigation.targets.${kind}.failed`)}</span>
        <Button type="button" variant="outline" onClick={list.retry}>{t('settings.navigation.targets.retry')}</Button>
      </div>
    );
  }
  if (list.status === 'forbidden' || list.status === 'incomplete') {
    return <p className="text-xs text-on-surface-variant">{t(`settings.navigation.targets.${kind}.${list.status}`)}</p>;
  }
  return null;
};
