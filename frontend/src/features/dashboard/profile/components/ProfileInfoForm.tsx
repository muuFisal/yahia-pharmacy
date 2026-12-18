import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Select } from '@/components/ui/Select/Select';
import { Button } from '@/components/ui/Button/Button';
import { FormSection } from '@/components/shared/FormPageShell';
import { useFormPage } from '@/hooks/useFormPage';
import { useLanguage } from '@/hooks/useLanguage';
import { useActiveLocales } from '@/hooks/useActiveLocales';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import { describeAuthError } from '@/features/dashboard/auth/lib/describeAuthError';
import AuthAlert from '@/features/dashboard/auth/components/AuthAlert';

export const ProfileInfoForm: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'auth']);
  const { adminProfile, refreshPermissions } = useDashboard();
  const { locales } = useActiveLocales();
  const { setLanguage } = useLanguage();
  const { values, setValue, isDirty, submit, submitError, isSubmitting } = useFormPage({
    initial: { name: adminProfile.name, phone: adminProfile.phone ?? '', locale: adminProfile.locale },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(async (v) => {
      await DashboardAuthService.updateProfile({
        name: v.name.trim(),
        phone: v.phone.trim() === '' ? null : v.phone.trim(),
        locale: v.locale,
      });
      await refreshPermissions();
      // The saved locale is also the UI language of this admin: apply it right away.
      if (v.locale !== adminProfile.locale && (v.locale === 'ar' || v.locale === 'en')) {
        setLanguage(v.locale);
      }
    }, t('dashboard:profile.info.saved'));
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FormSection title={t('dashboard:profile.info.title')} description={t('dashboard:profile.info.description')}>
        <AuthAlert message={describeAuthError(t, submitError, ['name', 'phone', 'locale'])} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={t('dashboard:profile.info.name')}
            value={values.name}
            onChange={(e) => setValue('name', e.target.value)}
            error={submitError?.getFieldError('name')}
          />
          <Input label={t('dashboard:profile.info.email')} type="email" value={adminProfile.email} readOnly disabled />
          <div className="flex flex-col gap-1.5">
            <Input
              label={t('dashboard:profile.info.phone')}
              type="tel"
              dir="ltr"
              value={values.phone}
              onChange={(e) => setValue('phone', e.target.value)}
              error={submitError?.getFieldError('phone')}
            />
            <p className="text-xs text-on-surface-variant">{t('dashboard:profile.info.phoneHint')}</p>
          </div>
          <Select
            label={t('dashboard:profile.info.locale')}
            name="locale"
            value={values.locale}
            onChange={(e) => setValue('locale', e.target.value)}
            options={locales.map((l) => ({ value: l.code, label: l.nativeName }))}
            error={submitError?.getFieldError('locale')}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? t('dashboard:profile.info.saving') : t('dashboard:profile.info.save')}
          </Button>
        </div>
      </FormSection>
    </form>
  );
};

export default ProfileInfoForm;
