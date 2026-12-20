import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import type { ImageState } from '@/features/dashboard/settings/api/settings.types';

const MAX_BYTES = 2 * 1024 * 1024; // mirrors the backend max:2048 (KB)

interface ImageFieldProps {
  label: string;
  value: ImageState;
  onChange: (value: ImageState) => void;
  /** MIME types accepted by the backend for this key (SVG is intentionally absent). */
  accept: readonly string[];
  error?: string;
  /** Format / size guidance shown under the control. */
  hint?: string;
}

/** Image control: preview of the stored or picked file, replace, and remove. */
export const ImageField: React.FC<ImageFieldProps> = ({ label, value, onChange, accept, error, hint }) => {
  const { t } = useTranslation('dashboard');
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const previewUrl = useMemo(() => (value.file ? URL.createObjectURL(value.file) : null), [value.file]);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (!picked) return;
    if (!accept.includes(picked.type)) return setLocalError(t('settings.image.invalidType'));
    if (picked.size > MAX_BYTES) return setLocalError(t('settings.image.tooLarge'));
    setLocalError(null);
    onChange({ ...value, file: picked, remove: false });
  };

  const shownUrl = value.remove ? null : previewUrl ?? value.url;
  const message = localError ?? error;
  const removeLabel = `${t('settings.image.remove')}: ${label}`;

  return (
    <div className="flex flex-col gap-2">
      <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-low">
          {shownUrl ? (
            <img src={shownUrl} alt={label} className="h-full w-full object-contain" />
          ) : (
            <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">image</span>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept.join(',')}
          className="hidden"
          aria-label={label}
          data-testid={`image-input-${label}`}
          onChange={handleSelect}
        />
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          {t(shownUrl ? 'settings.image.replace' : 'settings.image.choose')}
        </Button>
        {(shownUrl || value.file) && (
          <Button
            type="button"
            variant="outline"
            aria-label={removeLabel}
            onClick={() => onChange({ ...value, file: null, remove: !value.file })}
          >
            {t('settings.image.remove')}
          </Button>
        )}
      </div>
      {hint && <p className="text-xs text-on-surface-variant">{hint}</p>}
      {value.remove && <p className="text-xs text-on-surface-variant">{t('settings.image.willRemove')}</p>}
      {message && <span role="alert" className="text-caption font-caption text-error">{message}</span>}
    </div>
  );
};
