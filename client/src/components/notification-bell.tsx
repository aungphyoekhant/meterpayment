import { useState } from 'react'
import { Bell, Radio } from 'lucide-react'
import { Link } from '@tanstack/react-router'

import { useNotifications } from '@/features/notifications/use-notifications'
import { NotificationInbox } from '@/features/notifications/notification-inbox'
import { getToken } from '@/features/auth/session'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function NotificationBell({
  meterId,
  memberToken,
  triggerClassName,
}: {
  meterId?: number
  memberToken?: string
  triggerClassName?: string
}) {
  const isMember = memberToken !== undefined
  const [open, setOpen] = useState(false)

  const { items, unread, remove, clear, isRemoving, isClearing } =
    useNotifications({
      token: memberToken ?? getToken() ?? undefined,
      meterId,
    })

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        className={cn('relative', triggerClassName)}
        onClick={() => setOpen(true)}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-0 sm:max-w-md">
           <DialogHeader className="px-4 py-3">
            <div className="flex items-center justify-between">
              <DialogTitle>Notifications</DialogTitle>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Radio className="h-3 w-3 text-primary" />
                Live
              </span>
            </div>
            <DialogDescription className="sr-only">
              The latest notifications. Open the full page for the history.
            </DialogDescription>
          </DialogHeader>

          <NotificationInbox
            items={items}
            onDelete={isMember ? undefined : remove}
            onClear={!isMember && meterId ? () => clear(meterId) : undefined}
            isRemoving={isRemoving}
            isClearing={isClearing}
          />

          {/* The office inbox has a full page; a member's inbox is this list. */}
          {!isMember ? (
             <div className="px-4 py-2">
              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                <Link to="/notifications" onClick={() => setOpen(false)}>
                  View all notifications
                </Link>
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
