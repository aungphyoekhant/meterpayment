import type { ReactNode } from 'react'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useState } from 'react'
import type { Notification } from '@/types'

interface NotificationInboxProps {
  items: Notification[]
  /** Deletes one notification. Omit to hide the delete action. */
  onDelete?: (id: number) => void
  /** Deletes every notification. Omit to hide the clear action. */
  onClear?: () => void
  isRemoving?: boolean
  isClearing?: boolean
  empty?: ReactNode
  className?: string
}

/** The notification list, shared by the header dialog and the full page. */
export function NotificationInbox({
  items,
  onDelete,
  onClear,
  isRemoving,
  isClearing,
  empty,
  className,
}: NotificationInboxProps) {
  const [confirmClear, setConfirmClear] = useState(false)

  return (
    <div className={className}>
      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          {empty ?? 'Nothing yet.'}
        </div>
      ) : (
        <ScrollArea className={className ? undefined : 'max-h-72'}>
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="group relative px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{item.title}</p>
                  {!item.isRead ? (
                    <Badge className="shrink-0 text-[10px]">New</Badge>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">{item.message}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString()}
                </p>

                {onDelete ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete notification"
                    disabled={isRemoving}
                    className="absolute right-2 top-2 h-6 w-6 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}

      {onClear ? (
        <>
          <div className="border-t px-4 py-2">
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              disabled={isClearing || items.length === 0}
              onClick={() => setConfirmClear(true)}
            >
              Clear all
            </Button>
          </div>

          <ConfirmDialog
            open={confirmClear}
            onOpenChange={setConfirmClear}
            onConfirm={() => {
              onClear()
              setConfirmClear(false)
            }}
            pending={isClearing}
            title="Clear notifications"
            description="Delete every notification for this meter? This cannot be undone."
            confirmLabel="Clear all"
          />
        </>
      ) : null}
    </div>
  )
}
