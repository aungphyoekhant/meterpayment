import { createFileRoute } from '@tanstack/react-router'

import { getUser } from '@/features/auth/session'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

function Profile() {
  const user = getUser()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-muted-foreground">Your account on this system</p>
      </div>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Email</p>
            <p className="text-sm font-medium">{user?.email ?? '—'}</p>
          </div>
          <Separator />
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Role</p>
            <Badge>{user?.role ?? '—'}</Badge>
          </div>
          <Separator />
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">User ID</p>
            <p className="text-sm font-medium">{user?.id ?? '—'}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/profile')({
  component: Profile,
})
