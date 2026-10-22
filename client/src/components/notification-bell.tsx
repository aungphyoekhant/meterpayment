import { Bell, Radio } from 'lucide-react'

import { useNotifications } from '@/features/notifications/use-notifications'
import { getToken } from '@/features/auth/session'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'

/**
 * The notification inbox.
 *
 * With a meter number and phone it is a meter holder's inbox and the socket
 * joins that meter's room. Without them it is the office inbox and the
 * socket joins the room that receives every notification.
 */
export function NotificationBell({
  meterId,
  meterNumber,
  phone,
}: {
  meterId?: number
  meterNumber?: string
  phone?: string
}) {
  const isMember = Boolean(meterNumber && phone)

  const { items, unread } = useNotifications({
    token: isMember ? undefined : (getToken() ?? undefined),
    meterId,
    meterNumber,
    phone,
  })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2">
          <p className="text-sm font-medium">Notifications</p>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Radio className="h-3 w-3 text-primary" />
            Live
          </span>
        </div>
        <ScrollArea className="max-h-72">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              Nothing yet.
            </p>
          ) : (
            <ul className="divide-y">
              {items.map((item) => (
                <li key={item.id} className="px-4 py-3">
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
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
