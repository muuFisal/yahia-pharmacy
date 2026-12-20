import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/cn';

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({ className, ...props }) => (
  <div className="overflow-x-auto rounded-2xl border border-outline-variant/30">
    <table className={cn('w-full text-start text-sm', className)} {...props} />
  </div>
);

export interface TableSort {
  /** One key per column (same order as `columns`); `null` leaves that column unsortable. */
  keys: Array<string | null>;
  active: string | null;
  direction: 'asc' | 'desc';
  onSort: (key: string) => void;
}

/** Plain headers by default; pass `sort` to make chosen columns keyboard-operable sort buttons with `aria-sort`. */
export const TableHead: React.FC<{ columns: string[]; sort?: TableSort }> = ({ columns, sort }) => (
  <thead className="bg-surface-container-low">
    <tr>
      {columns.map((c, index) => {
        const key = sort?.keys[index] ?? null;
        if (!sort || key === null) {
          return (
            <th key={`${index}:${c}`} scope="col" className="px-4 py-3 text-start font-semibold text-on-surface-variant">
              {c}
            </th>
          );
        }
        const isActive = sort.active === key;
        const ariaSort = isActive ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none';
        const icon = isActive ? (sort.direction === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more';
        return (
          <th key={`${index}:${c}`} scope="col" aria-sort={ariaSort} className="px-4 py-3 text-start font-semibold text-on-surface-variant">
            <button
              type="button"
              onClick={() => sort.onSort(key)}
              className={cn('inline-flex items-center gap-1 rounded-lg font-semibold hover:text-on-surface focus-visible:outline-2 focus-visible:outline-primary', isActive && 'text-on-surface')}
            >
              {c}
              <span aria-hidden="true" className="material-symbols-outlined text-icon-sm">{icon}</span>
            </button>
          </th>
        );
      })}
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
