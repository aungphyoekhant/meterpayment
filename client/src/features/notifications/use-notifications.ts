import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { notificationsService } from '@/services/notifications.service'
import { getToken } from '@/features/auth/session'
import type { Notification } from '@/types'

/**
 * Notifications of one meter, or of every meter when `meterId` is omitted.
 *
 * Two sources are merged: the history from `GET /notifications` and the live
 * events from the `GET /notifications/events` stream. The stream is public
 * (EventSource cannot send an Authorization header) and is scoped to a meter
 * with the `meterId` query parameter.
 */
export function useNotifications(meterId?: number) {
  const [live, setLive] = useState<Notification[]>([])

  useEffect(() => {
    const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
    const url = new URL(`${base}/notifications/events`)
    if (meterId) url.searchParams.set('meterId', String(meterId))

    const source = new EventSource(url.toString())

    source.onmessage = (event) => {
      try {
        const notification = JSON.parse(event.data) as Notification
        setLive((current) => [
          notification,
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, 50))
      } catch {
        // Ignore frames that are not notifications.
      }
    }

    return () => source.close()
  }, [meterId])

  const history = useQuery({
    queryKey: ['notifications', meterId ?? 'all'],
    queryFn: () => notificationsService.list(meterId),
    // The list endpoint needs a session; the live stream works without one.
    enabled: !!getToken(),
    staleTime: 30_000,
  })

  const items = [
    ...live,
    ...(history.data?.data ?? []).filter(
      (item) => !live.some((entry) => entry.id === item.id),
    ),
  ]

  return {
    items,
    unread: items.filter((item) => !item.isRead).length,
    isLoading: history.isLoading,
    isError: history.isError,
  }
}
