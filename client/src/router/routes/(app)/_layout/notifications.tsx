import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Bell, Send } from 'lucide-react'

import { useNotifications } from '@/features/notifications/use-notifications'
import { NotificationInbox } from '@/features/notifications/notification-inbox'
import { NotificationSendDialog } from '@/features/notifications/notification-send-dialog'
import { getToken } from '@/features/auth/session'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'

function NotificationsPage() {
  const [sendOpen, setSendOpen] = useState(false)

  const { items, remove, isRemoving } = useNotifications({
    token: getToken() ?? undefined,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Every message sent to a meter holder"
        actions={
          <Button onClick={() => setSendOpen(true)}>
            <Send className="mr-2 h-4 w-4" />
            Send notification
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          <NotificationInbox
            items={items}
            onDelete={remove}
            isRemoving={isRemoving}
            empty={
              <span className="flex flex-col items-center gap-2">
                <Bell className="h-8 w-8" />
                No notifications yet
              </span>
            }
          />
        </CardContent>
      </Card>

      <NotificationSendDialog open={sendOpen} onOpenChange={setSendOpen} />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/notifications')({
  component: NotificationsPage,
  head: () => ({ meta: [{ title: 'Notifications · Meter Payment' }] }),
})
