import { useEffect, useState } from 'react'
import { Bell, Radio } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'

interface LiveNotification {
  id: number
  title: string
  message: string
  createdAt?: string
}

/**
 * Subscribes to the backend SSE stream (GET /notifications/events).
 * EventSource cannot send an Authorization header, which is why the
 * endpoint is @Public() on the backend.
 */
export function NotificationBell() {
  const [items, setItems] = useState<LiveNotification[]>([])
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
    const source = new EventSource(`${base}/notifications/events`)

    source.onopen = () => setConnected(true)
    source.onerror = () => setConnected(false)
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as LiveNotification
        setItems((current) => [payload, ...current].slice(0, 20))
      } catch {
        // Ignore frames that are not JSON notifications.
      }
    }

    return () => source.close()
  }, [])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
          <Bell className="h-4 w-4" />
          {items.length > 0 ? (
            <span className="absolute right-1 top-1 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2">
          <p className="text-sm font-medium">Notifications</p>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Radio className={connected ? 'h-3 w-3 text-primary' : 'h-3 w-3'} />
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
        <ScrollArea className="max-h-72">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              Nothing yet.
            </p>
          ) : (
            <ul className="divide-y">
              {items.map((item, index) => (
                <li key={`${item.id}-${index}`} className="px-4 py-3">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
