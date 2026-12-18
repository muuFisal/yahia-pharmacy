import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { toApiError } from '@/lib/api/errors';
import { consumeLoginNotice } from '@/lib/auth/session';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { useToast } from '@/hooks/useToast';
import { useBranding } from '@/hooks/useBranding';
import AuthShell from '@/features/dashboard/auth/components/AuthShell';

export const AdminLogin: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { brandName } = useBranding();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);

  // A forced logout (e.g. the account was disabled) leaves a one-shot notice for this page.
  useEffect(() => {
    if (consumeLoginNotice() === 'accountDisabled') {
      showToast(t('dashboard:login.accountDisabled'), 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await DashboardAuthService.login(formData);
      showToast(t('dashboard:login.success'), 'success');
      navigate('/admin/dashboard', { replace: true });
    } catch (err: unknown) {
      const error = toApiError(err);
      if (error.code === 'ACCOUNT_DISABLED') {
        showToast(t('dashboard:login.accountDisabled'), 'error');
      } else if (error.status === 429) {
        showToast(t('dashboard:login.tooManyAttempts'), 'error');
      } else if (error.code === 'NETWORK_ERROR') {
        showToast(t('dashboard:login.networkError'), 'error');
      } else {
        showToast(t('dashboard:login.failed'), 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('dashboard:login.title')}
      subtitle={`${brandName} — ${t('dashboard:login.subtitle')}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-on-surface mb-1.5">
            {t('dashboard:login.email')}
          </label>
          <Input
            required
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="admin@domain.com"
            className="w-full"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-on-surface mb-1.5">
            {t('dashboard:login.password')}
          </label>
          <Input
            required
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder="••••••••"
            className="w-full"
          />
          <div className="mt-2 text-end">
            <Link to="/admin/forgot-password" className="text-xs font-semibold text-primary">
              {t('dashboard:login.forgotPassword')}
            </Link>
          </div>
        </div>

        <Button type="submit" disabled={isLoading} className="w-full mt-6 shadow-lg shadow-primary/20">
          {isLoading ? (
            <span className="flex items-center gap-2 justify-center">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>{t('common:loading')}</span>
            </span>
          ) : (
            t('dashboard:login.submit')
          )}
        </Button>
      </form>
    </AuthShell>
  );
};

export default AdminLogin;
