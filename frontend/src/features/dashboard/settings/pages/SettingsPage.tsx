import React, { useCallback, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { usePermissions } from '@/hooks/usePermissions';
import { GROUP_PERMISSIONS, SETTING_GROUPS, isSettingGroup, type SettingGroup } from '../api/settings.types';
import { AnnouncementTab } from '../components/AnnouncementTab';
import { ContactTab } from '../components/ContactTab';
import { HomeTab } from '../components/HomeTab';
import { IdentityTab } from '../components/IdentityTab';
import { PlatformTab } from '../components/PlatformTab';
import { SETTINGS_BASE_PATH, SettingsTabs } from '../components/SettingsTabs';
import { SeoTab } from '../components/SeoTab';
import type { SettingsTabProps } from '../components/settingsTab.types';

const TABS: Record<SettingGroup, React.FC<SettingsTabProps>> = {
  identity: IdentityTab,
  contact: ContactTab,
  home: HomeTab,
  seo: SeoTab,
  platform: PlatformTab,
  announcement: AnnouncementTab,
};

/** `/admin/dashboard/settings/:group` — one tab per group the admin may view. */
export const SettingsPage: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const navigate = useNavigate();
  const { group } = useParams();
  const { hasPermission } = usePermissions();
  // Bumped after each save: remounts the tab so it reloads the stored values (picked files become URLs).
  const [version, setVersion] = useState(0);
  const dirtyRef = useRef(false);
  const [pending, setPending] = useState<SettingGroup | null>(null);
  const onDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);
  const go = (target: SettingGroup) => navigate(`${SETTINGS_BASE_PATH}/${target}`);
  const requestTab = (target: SettingGroup) => (dirtyRef.current ? setPending(target) : go(target));

  const viewable = SETTING_GROUPS.filter((g) => hasPermission(GROUP_PERMISSIONS[g].view));
  if (viewable.length === 0) return <Navigate to="/admin/dashboard/forbidden" replace />;
  if (!isSettingGroup(group) || !viewable.includes(group)) {
    return <Navigate to={`${SETTINGS_BASE_PATH}/${viewable[0]}`} replace />;
  }

  const Tab = TABS[group];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon="settings" title={t('settings.title')} subtitle={t('settings.subtitle')} />
      <SettingsTabs groups={viewable} active={group} onSelect={requestTab} />
      <Tab
        key={`${group}-${version}`}
        canUpdate={hasPermission(GROUP_PERMISSIONS[group].update)}
        onSaved={() => setVersion((v) => v + 1)}
        onDirtyChange={onDirtyChange}
      />
      <ConfirmModal
        isOpen={pending !== null}
        type="warning"
        title={t('dashboard:settings.discard.title')}
        message={t('dashboard:settings.discard.message')}
        confirmText={t('dashboard:settings.discard.confirm')}
        cancelText={t('dashboard:settings.discard.cancel')}
        onClose={() => setPending(null)}
        onConfirm={() => {
          const target = pending;
          setPending(null);
          dirtyRef.current = false;
          if (target) go(target);
        }}
      />
    </div>
  );
};

export default SettingsPage;
