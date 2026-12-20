import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { FormSection } from '@/components/shared/FormPageShell';
import { toApiError, type ApiError } from '@/lib/api/errors';
import { useToast } from '@/hooks/useToast';
import { DashboardAuthService } from '@/services/dashboard-auth.service';
import { useDashboard } from '@/features/dashboard/context/DashboardContext';
import { describeAuthError } from '@/features/dashboard/auth/lib/describeAuthError';
import AuthAlert from '@/features/dashboard/auth/components/AuthAlert';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024; // mirrors the backend max:2048 (KB)

export const AvatarUploader: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'auth']);
  const { showToast } = useToast();
  const { adminProfile, refreshPermissions } = useDashboard();
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadingRef = useRef(false);
  const [selected, setSelected] = useState<{ file: File; url: string } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const urlRef = useRef<string | null>(null);

  const replaceSelection = (file: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = file ? URL.createObjectURL(file) : null;
    setSelected(file && urlRef.current ? { file, url: urlRef.current } : null);
  };

  // The object URL is revoked when the selection changes (above) and when the page unmounts.
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const initials = adminProfile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const previewUrl = selected?.url ?? null;
  const shownUrl = previewUrl ?? adminProfile.avatar_url;

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = '';
    setApiError(null);
    if (!picked) return;
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      setLocalError(t('dashboard:profile.avatar.invalidType'));
      return;
    }
    if (picked.size > MAX_BYTES) {
      setLocalError(t('dashboard:profile.avatar.tooLarge'));
      return;
    }
    setLocalError(null);
    replaceSelection(picked);
  };

  const handleUpload = async () => {
    if (!selected || uploadingRef.current) return;
    uploadingRef.current = true;
    setIsUploading(true);
    setApiError(null);
    try {
      await DashboardAuthService.uploadAvatar(selected.file);
    } catch (e) {
      setApiError(toApiError(e));
      uploadingRef.current = false;
      setIsUploading(false);
      return;
    }
    // The upload succeeded: a failed profile refresh must not read as an upload failure.
    try {
      await refreshPermissions();
    } catch {
      // the stale avatar is replaced on the next successful profile load
    } finally {
      replaceSelection(null);
      showToast(t('dashboard:profile.avatar.uploaded'), 'success');
      uploadingRef.current = false;
      setIsUploading(false);
    }
  };

  return (
    <FormSection title={t('dashboard:profile.avatar.title')} description={t('dashboard:profile.avatar.description')}>
      <AuthAlert message={localError ?? apiError?.getFieldError('avatar') ?? describeAuthError(t, apiError)} />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary text-xl font-bold text-on-primary">
          {shownUrl ? (
            <img
              src={shownUrl}
              alt={previewUrl ? t('dashboard:profile.avatar.previewAlt') : adminProfile.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{initials}</span>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          className="hidden"
          data-testid="avatar-input"
          onChange={handleSelect}
        />
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          {t('dashboard:profile.avatar.choose')}
        </Button>
        <Button type="button" disabled={!selected || isUploading} onClick={() => void handleUpload()}>
          {isUploading ? t('dashboard:profile.avatar.uploading') : t('dashboard:profile.avatar.upload')}
        </Button>
      </div>
    </FormSection>
  );
};

export default AvatarUploader;
