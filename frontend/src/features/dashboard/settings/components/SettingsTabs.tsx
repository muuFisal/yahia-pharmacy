import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import type { SettingGroup } from '../api/settings.types';

interface SettingsTabsProps {
  groups: readonly SettingGroup[];
  active: SettingGroup;
  /** Called instead of following the link, so the page can confirm discarding edits first. */
  onSelect: (group: SettingGroup) => void;
}

export const SETTINGS_BASE_PATH = '/admin/dashboard/settings';

/** Route-driven tab strip: one link per group the admin may view. */
export const SettingsTabs: React.FC<SettingsTabsProps> = ({ groups, active, onSelect }) => {
  const { t } = useTranslation('dashboard');
  return (
    <div
      role="tablist"
      aria-label={t('settings.tabsLabel')}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-1"
    >
      {groups.map((group) => {
        const selected = group === active;
        return (
          <Link
            key={group}
            to={`${SETTINGS_BASE_PATH}/${group}`}
            role="tab"
            onClick={(e) => {
              e.preventDefault();
              if (!selected) onSelect(group);
            }}
            aria-selected={selected}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              selected ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-variant',
            )}
          >
            {t(`settings.tabs.${group}`)}
          </Link>
        );
      })}
    </div>
  );
};
