import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { EmptyState } from '../feedback/EmptyState';

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' } as const;

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
}

export interface DataTableProps<T> {
  caption: string;
  columns: ReadonlyArray<DataColumn<T>>;
  rows: ReadonlyArray<T>;
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

/** Tabela semântica com rolagem horizontal contida (não quebra o layout). */
export function DataTable<T>({ caption, columns, rows, rowKey, emptyTitle = 'Nada para exibir', emptyDescription, className }: DataTableProps<T>) {
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} compact />;
  return (
    <div className={cn('max-w-full overflow-x-auto rounded-ww border border-line', className)}>
      <table className="w-full text-ink border-collapse text-sm">
        <caption className="ww-sr-only">{caption}</caption>
        <thead className="bg-surface-raised">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn('px-3 py-2 text-xs font-semibold uppercase tracking-wider text-ink-muted', ALIGN[c.align ?? 'left'])}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-line/70 hover:bg-surface-raised/40">
              {columns.map((c) => (
                <td key={c.key} className={cn('px-3 py-2 align-top text-ink', ALIGN[c.align ?? 'left'], c.className)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
