import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

export interface DataTableColumn<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Text this column contributes to the search box. Omit to exclude it. */
  searchText?: (row: T) => string
  /** Value this column sorts by. Defaults to `searchText`. */
  sortValue?: (row: T) => string | number
  align?: 'left' | 'right' | 'center'
  className?: string
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  isLoading?: boolean
  /** Rendered when the request failed. */
  error?: unknown
  /** Render a card list in place of the table. */
  renderCard?: (row: T) => ReactNode
  onRetry?: () => void
  /** Rendered when there is nothing to show. */
  empty?: ReactNode
  /** Search box placeholder. Omit to hide the search box. */
  searchPlaceholder?: string
  /** Rows per page in the client-side pager. */
  pageSize?: number
  /** Extra controls rendered next to the search box. */
  toolbar?: ReactNode
  /** True when the server holds more rows than were loaded. */
  hasMoreOnServer?: boolean
  className?: string
}

type SortDirection = 'asc' | 'desc'

/**
 * One table for every list in the app: search, sort, paginate, and the
 * loading, error and empty states.
 *
 * Search and sort run over the loaded rows. The backend's `search` is only
 * honoured when `searchField` is also sent and the column is a string, which
 * most of these tables are not, so filtering here is the only version that
 * actually works.
 *
 * shortcut: filtering covers the loaded page only (the backend caps a page
 * at 100 rows). Move filtering to the server once it accepts a field
 * whitelist and the dataset outgrows one page.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading,
  error,
  renderCard,
  onRetry,
  empty,
  searchPlaceholder = 'Search…',
  pageSize: initialPageSize = 10,
  toolbar,
  hasMoreOnServer = false,
  className,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const debouncedSearch = useDebouncedValue(search.trim().toLowerCase())

  const searchableColumns = columns.filter((column) => column.searchText)

  const filtered = useMemo(() => {
    if (!debouncedSearch) return rows
    return rows.filter((row) =>
      searchableColumns.some((column) =>
        column.searchText!(row).toLowerCase().includes(debouncedSearch),
      ),
    )
  }, [rows, searchableColumns, debouncedSearch])

  const sorted = useMemo(() => {
    if (!sortKey) return filtered
    const column = columns.find((candidate) => candidate.key === sortKey)
    if (!column) return filtered

    const value = column.sortValue ?? column.searchText
    if (!value) return filtered

    return [...filtered].sort((a, b) => {
      const left = value(a)
      const right = value(b)
      if (typeof left === 'number' && typeof right === 'number') {
        return sortDirection === 'asc' ? left - right : right - left
      }
      const comparison = String(left).localeCompare(String(right))
      return sortDirection === 'asc' ? comparison : -comparison
    })
  }, [filtered, columns, sortKey, sortDirection])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pageCount)
  const visible = sorted.slice((safePage - 1) * pageSize, safePage * pageSize)

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDirection('asc')
  }

  const isSortable = (column: DataTableColumn<T>) =>
    Boolean(column.sortValue ?? column.searchText)

  return (
    <div className={cn('space-y-3', className)}>
      {searchPlaceholder || toolbar ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {searchPlaceholder ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder={searchPlaceholder}
                className="pl-8"
                aria-label={renderCard ? 'Search list' : 'Search table'}
              />
            </div>
          ) : (
            <div />
          )}
          {renderCard ? (
            <select
              className="rounded-md border bg-background px-3 py-2 text-sm"
              aria-label="Sort cards"
              value={sortKey ? `${sortKey}:${sortDirection}` : ''}
              onChange={(event) => {
                const [key, direction] = event.target.value.split(':')
                setSortKey(key || null)
                setSortDirection(direction === 'desc' ? 'desc' : 'asc')
                setPage(1)
              }}
            >
              <option value="">Default order</option>
              {columns.filter((column) => isSortable(column) && typeof column.header === 'string').flatMap((column) => [
                <option key={`${column.key}:asc`} value={`${column.key}:asc`}>{column.header} ↑</option>,
                <option key={`${column.key}:desc`} value={`${column.key}:desc`}>{column.header} ↓</option>,
              ])}
            </select>
          ) : null}
          {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-6 text-center">
          <p className="text-sm font-medium text-destructive">
            Could not load this list
          </p>
          {onRetry ? (
            <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: Math.min(pageSize, 5) }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : sorted.length === 0 && renderCard && debouncedSearch && rows.length > 0 ? (
        <EmptyState title="No matching results" description="Try a different search." />
      ) : sorted.length === 0 ? (
        empty ?? (
          <EmptyState
            title="Nothing here yet"
            description="Records will appear once they are created."
          />
        )
      ) : (
        <>
          {renderCard ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((row) => <li key={rowKey(row)} className="min-w-0">{renderCard(row)}</li>)}
            </ul>
          ) : (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full caption-bottom text-sm">
              <thead className="bg-muted/50">
                <tr className="border-b">
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={cn(
                        'h-10 whitespace-nowrap px-4 text-left align-middle font-medium text-muted-foreground',
                        column.align === 'right' && 'text-right',
                        column.align === 'center' && 'text-center',
                      )}
                    >
                      {isSortable(column) ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          {column.header}
                          {sortKey === column.key ? (
                            sortDirection === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="border-b transition-colors hover:bg-muted/30"
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          'px-4 py-3 align-middle',
                          column.align === 'right' && 'text-right',
                          column.align === 'center' && 'text-center',
                          column.className,
                        )}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span>
                {sorted.length === 0
                  ? '0 rows'
                  : `${(safePage - 1) * pageSize + 1}-${Math.min(safePage * pageSize, sorted.length)} of ${sorted.length}`}
                {hasMoreOnServer ? ' (more on the server)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value))
                  setPage(1)
                }}
                className="rounded-md border bg-background px-1.5 py-1 text-xs"
                aria-label={renderCard ? 'Cards per page' : 'Rows per page'}
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size} / page
                  </option>
                ))}
              </select>
            </div>

            {pageCount > 1 ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage === 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <span>
                  Page {safePage} of {pageCount}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage === pageCount}
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
