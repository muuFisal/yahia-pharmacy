import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal/ConfirmModal';
import { RowActionButton } from '@/components/shared/RowActionButton';
import { ReorderButtons } from '@/features/dashboard/components/ReorderButtons';
import { useToast } from '@/hooks/useToast';
import { toApiError } from '@/lib/api/errors';
import { productsApi } from '../api/products.api';
import type { ProductGalleryImage } from '../api/products.types';

export const GALLERY_LIMIT = 8;
const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'] as const;
const MAX_BYTES = 4 * 1024 * 1024; // mirrors the backend max:4096 (KB)

interface Props {
  productId: number;
  initial: ProductGalleryImage[];
}

/** Gallery of an existing product: every action calls its endpoint at once and shows the server's result. */
export const ProductGalleryManager: React.FC<Props> = ({ productId, initial }) => {
  const { t } = useTranslation('dashboard');
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [images, setImages] = useState(initial);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ProductGalleryImage | null>(null);
  const full = images.length >= GALLERY_LIMIT;

  const guard = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setIsBusy(true);
    try {
      await work();
    } catch (e) {
      showToast(toApiError(e).message, 'error');
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    if (files.some((f) => !(ACCEPT as readonly string[]).includes(f.type))) return setMessage(t('catalog.products.gallery.invalidType'));
    if (files.some((f) => f.size > MAX_BYTES)) return setMessage(t('catalog.products.gallery.tooLarge'));
    if (images.length + files.length > GALLERY_LIMIT) return setMessage(t('catalog.products.gallery.limit', { max: GALLERY_LIMIT }));
    setMessage(null);
    void guard(async () => {
      const created = await productsApi.uploadImages(productId, files);
      setImages((current) => [...current, ...created]);
      setMessage(null);
    });
  };

  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (busy.current || target < 0 || target >= images.length) return;
    const previous = images;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
    void guard(async () => {
      try {
        setImages(await productsApi.reorderImages(productId, next.map((image) => image.id)));
      } catch (e) {
        setImages(previous);
        throw e;
      }
    });
  };

  const confirmRemove = () => {
    const target = removing;
    if (!target) return;
    void guard(async () => {
      try {
        await productsApi.removeImage(productId, target.id);
        setImages((current) => current.filter((image) => image.id !== target.id));
        setMessage(null);
        showToast(t('catalog.products.gallery.deleted'), 'success');
      } finally {
        setRemoving(null);
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-on-surface-variant" dir="ltr">{`${images.length} / ${GALLERY_LIMIT}`}</span>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT.join(',')}
          className="hidden"
          aria-label={t('catalog.products.gallery.add')}
          data-testid="gallery-input"
          disabled={full || isBusy}
          onChange={onPick}
        />
        <Button type="button" variant="outline" disabled={full || isBusy} onClick={() => inputRef.current?.click()}>
          {t('catalog.products.gallery.add')}
        </Button>
      </div>
      {full && <p className="text-xs text-on-surface-variant">{t('catalog.products.gallery.full', { max: GALLERY_LIMIT })}</p>}
      {message && <span role="alert" className="text-caption font-caption text-error">{message}</span>}
      {images.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-outline-variant/30 p-6 text-center text-sm text-on-surface-variant">
          {t('catalog.products.gallery.empty')}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li key={image.id} className="flex flex-col gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-2">
              <div className="aspect-square overflow-hidden rounded-xl bg-surface-container">
                {image.url && <img src={image.url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="flex items-center justify-between">
                <ReorderButtons index={index} count={images.length} disabled={isBusy} onMove={move} />
                <RowActionButton icon="delete" tone="danger" label={t('catalog.products.gallery.delete')} disabled={isBusy} onClick={() => setRemoving(image)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={confirmRemove}
        isLoading={isBusy}
        title={t('catalog.products.gallery.confirmTitle')}
        message={t('catalog.products.gallery.confirmMessage')}
        confirmText={t('rowActions.delete')}
      />
    </div>
  );
};

export default ProductGalleryManager;
