import type { ReactNode } from 'react'

import { DataTable, type DataTableColumn } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/empty-state'
import type { BillListItem } from '@/types'

interface BillsTableProps {
  bills: BillListItem[]
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  /** Shown when there is nothing to list. */
  empty?: ReactNode
  /** Adds a Pay action per unpaid bill. */
  onPay?: (bill: BillListItem) => void
  onWalletPay?: (bill: BillListItem) => void
  /** Shows the meter of each bill. */
  showMeter?: boolean
  searchPlaceholder?: string
  /** Controls rendered next to the search box. */
  toolbar?: ReactNode
  renderCard?: (bill: BillListItem) => ReactNode
}

/** The bills table, shared by the office list, the member list and a meter. */
export function BillsTable({
  bills,
  isLoading,
  error,
  onRetry,
  empty,
  onPay,
  onWalletPay,
  showMeter = false,
  searchPlaceholder = 'Search by bill, member or meter…',
  toolbar,
  renderCard,
}: BillsTableProps) {
  const columns: DataTableColumn<BillListItem>[] = [
    {
      key: 'id',
      header: 'Bill',
      searchText: (bill) => `#${bill.id}`,
      sortValue: (bill) => bill.id,
      cell: (bill) => <span className="font-medium">#{bill.id}</span>,
    },
    ...(showMeter
      ? ([
          {
            key: 'meter',
            header: 'Meter',
            searchText: (bill: BillListItem) =>
              `${bill.meter?.meterNumber ?? ''} ${bill.meter?.memberName ?? ''}`,
            cell: (bill: BillListItem) =>
              bill.meter ? (
                <span>
                  {bill.meter.meterNumber}
                  <span className="block text-xs text-muted-foreground">
                    {bill.meter.memberName}
                  </span>
                </span>
              ) : (
                `#${bill.meterId}`
              ),
          },
        ] as DataTableColumn<BillListItem>[])
      : []),
    {
      key: 'previousReading',
      header: 'Previous',
      searchText: (bill) => bill.previousReading,
      sortValue: (bill) => Number(bill.previousReading),
      cell: (bill) => bill.previousReading,
    },
    {
      key: 'currentReading',
      header: 'Current',
      searchText: (bill) => bill.currentReading,
      sortValue: (bill) => Number(bill.currentReading),
      cell: (bill) => bill.currentReading,
    },
    {
      key: 'usage',
      header: 'Consumption',
      align: 'right',
      searchText: (bill) => bill.usage,
      sortValue: (bill) => Number(bill.usage),
      cell: (bill) => bill.usage,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      searchText: (bill) => bill.amount,
      sortValue: (bill) => Number(bill.amount),
      cell: (bill) => <span className="font-medium">{bill.amount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      searchText: (bill) => bill.status,
      sortValue: (bill) => bill.status,
      cell: (bill) => <StatusBadge status={bill.status} />,
    },
    {
      key: 'dueDate',
      header: 'Due',
      sortValue: (bill) => new Date(bill.dueDate).getTime(),
      cell: (bill) => new Date(bill.dueDate).toLocaleDateString(),
    },
    ...(onPay
      ? ([
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (bill: BillListItem) =>
              bill.status === 'PAID' || bill.status === 'CANCELLED' ? (
                <span className="text-sm text-muted-foreground">
                  {bill.status === 'PAID' ? 'Paid' : 'Cancelled'}
                </span>
              ) : (
                <div className="flex flex-wrap justify-end gap-2">
                  {onWalletPay ? <Button size="sm" onClick={() => onWalletPay(bill)}>Pay with NFC wallet</Button> : null}
                  <Button size="sm" variant={onWalletPay ? 'outline' : 'default'} onClick={() => onPay(bill)}>
                    {onWalletPay ? 'Submit receipt' : 'Pay'}
                  </Button>
                </div>
              ),
          },
        ] as DataTableColumn<BillListItem>[])
      : []),
  ]

  return (
    <DataTable
      columns={columns}
      rows={bills}
      rowKey={(bill) => bill.id}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder={searchPlaceholder}
      toolbar={toolbar}
      renderCard={renderCard}
      empty={
        empty ?? (
          <EmptyState
            title="No bills"
            description="Bills appear here once one is issued for this meter."
          />
        )
      }
    />
  )
}
