import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({ className, ...props }) => (
  <div className="overflow-x-auto rounded-2xl border border-outline-variant/30">
    <table className={cn('w-full text-start text-sm', className)} {...props} />
  </div>
);

export const TableHead: React.FC<{ columns: string[] }> = ({ columns }) => (
  <thead className="bg-surface-container-low">
    <tr>
      {columns.map((c) => (
        <th key={c} scope="col" className="px-4 py-3 text-start font-semibold text-on-surface-variant">
          {c}
        </th>
      ))}
    </tr>
  </thead>
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({ className, ...props }) => (
  <tr className={cn('border-t border-outline-variant/30 hover:bg-surface-container-low', className)} {...props} />
);

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ className, ...props }) => (
  <td className={cn('px-4 py-3 text-on-surface', className)} {...props} />
);

interface TableEmptyProps {
  colSpan: number;
  isLoading?: boolean;
  error?: string | null;
  message?: string;
}

/** Single-row slot for the three non-data states: loading, error, empty. */
export const TableEmpty: React.FC<TableEmptyProps> = ({ colSpan, isLoading, error, message }) => {
  const { t } = useTranslation('common');
  let content: React.ReactNode = message ?? t('ui.table.empty');
  if (isLoading) content = <span role="status">{t('ui.table.loading')}</span>;
  else if (error) content = <span role="alert" className="text-error">{error}</span>;
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-on-surface-variant">
        {content}
      </td>
    </tr>
  );
};
