import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Skeleton } from '@/components/ui/Skeleton/Skeleton';
import type { ApiError } from '@/lib/api/errors';

interface Props {
  error: ApiError;
  forbiddenMessage: string;
  failedMessage: string;
  /** Omitted when retrying cannot help (e.g. a malformed id): no retry button. */
  onRetry?: () => void;
}

/** Error banner of a list page: a 403 shows the permission message, anything else offers a retry. */
export const ListFeedback: React.FC<Props> = ({ error, forbiddenMessage, failedMessage, onRetry }) => {
  const { t } = useTranslation('common');
  const forbidden = error.status === 403;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-error/20 bg-error/10 p-4 text-error">
      <span>{forbidden ? forbiddenMessage : failedMessage}</span>
      {!forbidden && onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t('retry')}
        </Button>
      )}
    </div>
  );
};

export default ListFeedback;

/** Loading slot of a table body: one Skeleton block spanning every column. */
export const TableSkeletonRow: React.FC<{ colSpan: number }> = ({ colSpan }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-6">
      <Skeleton lines={5} />
    </td>
  </tr>
);
