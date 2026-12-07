import type { ReactNode } from 'react';
import { EmptyState } from './EmptyState';

/**
 * Column specification for the typed DataTable component.
 */
export interface DataTableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly align?: 'left' | 'right';
  readonly render: (row: T) => ReactNode;
}

/**
 * Props accepted by the typed DataTable component.
 */
export interface DataTableProps<T> {
  readonly columns: readonly DataTableColumn<T>[];
  readonly rows: readonly T[];
  readonly getRowKey: (row: T) => string;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly onRowClick?: (row: T) => void;
}

/**
 * High-legibility typed data table supporting numeric column alignment and empty states.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyTitle = 'No records found',
  emptyDescription = 'Items will appear here once available.',
  onRowClick,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
            {columns.map((column) => (
              <th
                key={column.key}
                className={`py-2.5 px-3 first:pl-0 last:pr-0 ${
                  column.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={
                onRowClick
                  ? 'hover:bg-slate-50 cursor-pointer transition-colors'
                  : 'hover:bg-slate-50'
              }
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`py-3 px-3 first:pl-0 last:pr-0 align-top ${
                    column.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
