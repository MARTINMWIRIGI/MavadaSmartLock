import React from 'react';
import { Inbox } from 'lucide-react';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = 'No records available',
  emptyMessage = 'No records match the current filter criteria.',
  emptyAction,
  onRowClick,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <Inbox className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-3 font-display text-sm font-semibold text-[#111113]">{emptyTitle}</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500 leading-relaxed">{emptyMessage}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-[#F7F9FC] text-xs font-semibold text-slate-600">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-5 py-3 whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={
                onRowClick
                  ? 'cursor-pointer transition-colors duration-150 hover:bg-[#F7F9FC]'
                  : 'transition-colors duration-150 hover:bg-[#F7F9FC]/70'
              }
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-5 py-3.5 ${
                    col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                  } ${col.className ?? ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
