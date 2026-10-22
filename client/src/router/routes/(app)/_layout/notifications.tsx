import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { NotificationSendDialog } from '@/features/notifications/notification-send-dialog'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/empty-state'
import { Bell } from 'lucide-react'

function Notifications() {
  const [sendOpen, setSendOpen] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Send bill reminders to meter holders"
        actions={
          <Button onClick={() => setSendOpen(true)}>
            <Bell className="mr-2 h-4 w-4" />
            Send notification
          </Button>
        }
      />

      <EmptyState
        icon={<Bell className="h-8 w-8" />}
        title="No notifications sent yet"
        description="Send a reminder to a meter holder. Notifications are delivered over the live event stream."
        action={
          <Button onClick={() => setSendOpen(true)}>Send notification</Button>
        }
      />

      <NotificationSendDialog open={sendOpen} onOpenChange={setSendOpen} />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/notifications')({
  component: Notifications,
})
