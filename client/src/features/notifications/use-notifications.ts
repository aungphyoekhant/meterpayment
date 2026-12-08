import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { io } from 'socket.io-client'

import { notificationsService } from '@/services/notifications.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import type { Notification } from '@/types'

export interface NotificationCredentials {
  token?: string
  meterId?: number
}

/**
 * Notifications of one meter, or of every meter when no meter is given.
 *
 * Two sources are merged: the history from `GET /notifications` and the live
 * events from the notification websocket. The socket joins a room on connect:
 * the meter's room for a meter holder, the office room for an owner.
 */
export function useNotifications(credentials: NotificationCredentials = {}) {
  const { token, meterId } = credentials
  const [live, setLive] = useState<Notification[]>([])

  useEffect(() => {
    if (!token) return

    const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
    const socket = io(base, {
      auth: { token },
      transports: ['websocket', 'polling'],
    })

    socket.on('notification', (notification: Notification) => {
      setLive((current) => [
        notification,
        ...current.filter((item) => item.id !== notification.id),
      ].slice(0, 50))
    })

    socket.on('auth_error', (payload: { message?: string }) => {
      console.warn('Notification socket rejected:', payload?.message)
    })

    return () => {
      socket.close()
    }
  }, [token])

  const history = useQuery({
    queryKey: ['notifications', meterId === undefined ? 'office' : 'member', meterId],
    queryFn: () => notificationsService.list(meterId),
    enabled: Boolean(token),
    staleTime: 30_000,
  })

  const items = [
    ...live,
    ...(history.data?.data ?? []).filter(
      (item) => !live.some((entry) => entry.id === item.id),
    ),
  ]

  const remove = useApiMutation({
    mutationFn: (id: number) => notificationsService.remove(id),
    successMessage: 'Notification deleted',
    invalidate: [['notifications']],
    // Drop it from the live list too, the socket does not replay deletions.
    onSuccess: (_result, id) =>
      setLive((current) => current.filter((item) => item.id !== id)),
  })

  const clear = useApiMutation({
    mutationFn: (id: number) => notificationsService.clear(id),
    successMessage: 'Notifications cleared',
    invalidate: [['notifications']],
    onSuccess: (_result, meterId) =>
      setLive((current) => current.filter((item) => item.meterId !== meterId)),
  })

  return {
    items,
    unread: items.filter((item) => !item.isRead).length,
    isLoading: history.isLoading,
    isError: history.isError,
    remove: remove.mutate,
    clear: clear.mutate,
    isRemoving: remove.isPending,
    isClearing: clear.isPending,
  }
}
