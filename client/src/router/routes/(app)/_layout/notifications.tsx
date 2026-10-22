import { createFileRoute } from '@tanstack/react-router'
import { NotificationSendDialog } from '@/features/notifications/notification-send-dialog'

function Notifications() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <p className="text-muted-foreground">Send bill reminders to meter holders</p>
      </div>
      <NotificationSendDialog />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/notifications')({
  component: Notifications,
})
