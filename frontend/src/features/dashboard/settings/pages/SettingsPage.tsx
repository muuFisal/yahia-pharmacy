import React, { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/ui/PageHeader/PageHeader';
import { usePermissions } from '@/hooks/usePermissions';
import { GROUP_PERMISSIONS, SETTING_GROUPS, isSettingGroup, type SettingGroup } from '../api/settings.types';
import { AnnouncementTab } from '../components/AnnouncementTab';
import { ContactTab } from '../components/ContactTab';
import { HomeTab } from '../components/HomeTab';
import { IdentityTab } from '../components/IdentityTab';
import { MessagingTab } from '../components/MessagingTab';
import { NavigationTab } from '../components/NavigationTab';
import { PlatformTab } from '../components/PlatformTab';
import { PrivacyTab } from '../components/PrivacyTab';
import { SETTINGS_BASE_PATH, SettingsTabs } from '../components/SettingsTabs';
import { SeoTab } from '../components/SeoTab';
import type { SettingsTabProps } from '../components/settingsTab.types';

const TABS: Record<SettingGroup, React.FC<SettingsTabProps>> = {
  identity: IdentityTab,
  contact: ContactTab,
  home: HomeTab,
  navigation: NavigationTab,
  messaging: MessagingTab,
  privacy: PrivacyTab,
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
  // A dirty tab is guarded by the dashboard-wide leave guard (useFormPage registers it): switching tabs is a
  // navigation like any other, so back/forward and every other link ask the same question.
  const requestTab = (target: SettingGroup) => navigate(`${SETTINGS_BASE_PATH}/${target}`);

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
      />
    </div>
  );
};

export default SettingsPage;
