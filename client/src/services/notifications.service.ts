import { api } from './api'
import type {
  ApiEnvelope,
  Notification,
  NotificationResponse,
} from '@/types'

export interface SendNotificationInput {
  meterId: number
  title: string
  message: string
}

export const notificationsService = {
  send: (input: SendNotificationInput) =>
    api.post<NotificationResponse>('/notifications/send', input),

  /** The notifications of one meter, or all of them when no meter is given. */
  list: (meterId?: number) =>
    api.get<ApiEnvelope<Notification[]>>('/notifications', {
      params: meterId ? { meterId } : undefined,
    }),

  /** Deletes one notification. */
  remove: (id: number) =>
    api.delete<ApiEnvelope<{ id: number; deleted: boolean }>>(
      `/notifications/${id}`,
    ),

  /** Deletes every notification of one meter. */
  clear: (meterId: number) =>
    api.delete<ApiEnvelope<{ deletedCount: number }>>('/notifications', {
      params: { meterId },
    }),
}
