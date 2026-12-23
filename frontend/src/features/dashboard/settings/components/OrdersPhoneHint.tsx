import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { GROUP_PERMISSIONS } from '../api/settings.types';
import { SETTINGS_BASE_PATH } from './SettingsTabs';

/** Points to the tab holding the orders WhatsApp number, from the tabs where admins look for it first. */
export const OrdersPhoneHint: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const { hasPermission } = usePermissions();
  if (!hasPermission(GROUP_PERMISSIONS.platform.view)) return null;

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
      <span className="material-symbols-outlined text-icon-md" aria-hidden="true">info</span>
      <span>{t('settings.ordersPhoneHint.text')}</span>
      <Link to={`${SETTINGS_BASE_PATH}/platform`} className="font-semibold text-primary underline-offset-4 hover:underline">
        {t('settings.ordersPhoneHint.link')}
      </Link>
    </p>
  );
};

export default OrdersPhoneHint;
