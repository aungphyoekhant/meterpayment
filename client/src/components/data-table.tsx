import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export interface Column<T> {
  /** Row key. */
  key: string
  /** Header label. */
  header: ReactNode
  /** Render a cell for a row. */
  cell: (row: T, rowIndex: number) => ReactNode
  align?: 'left' | 'right' | 'center'
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  /** Applied when the consumer provides row ids. */
  rowKey?: (row: T) => string | number
  className?: string
}

export function DataTable<T>({ columns, rows, rowKey, className }: DataTableProps<T>) {
  const getKey = rowKey ?? ((row: T) => String((row as { id?: number }).id ?? Math.random()))

  return (
    <div className={cn('rounded-md border', className)}>
      <table className="w-full caption-bottom text-sm">
        <thead className="bg-muted/50">
          <tr className="border-b">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  'h-10 px-4 text-left align-middle font-medium text-muted-foreground',
                  column.align === 'right' && 'text-right',
                  column.align === 'center' && 'text-center',
                  column.align === 'right' && 'pr-4',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={getKey(row)} className="border-b transition-colors hover:bg-muted/30">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-4 py-3 align-middle',
                    column.align === 'right' && 'text-right',
                    column.align === 'center' && 'text-center',
                  )}
                >
                  {column.cell(row, rowIndex)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
