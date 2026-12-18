import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/ui/PageHeader/PageHeader';
import ProfileInfoForm from '../components/ProfileInfoForm';
import AvatarUploader from '../components/AvatarUploader';
import ChangePasswordForm from '../components/ChangePasswordForm';

export const ProfilePage: React.FC = () => {
  const { t } = useTranslation('dashboard');
  // Bumped after a password change to remount the form with empty fields.
  const [passwordFormKey, setPasswordFormKey] = useState(0);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader icon="account_circle" title={t('profile.title')} subtitle={t('profile.subtitle')} />
      <ProfileInfoForm />
      <AvatarUploader />
      <ChangePasswordForm key={passwordFormKey} onChanged={() => setPasswordFormKey((k) => k + 1)} />
    </div>
  );
};

export default ProfilePage;
