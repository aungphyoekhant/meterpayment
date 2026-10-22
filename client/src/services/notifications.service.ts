import { api } from './api'
import type { NotificationResponse } from '@/types'

export interface SendNotificationInput {
  meterId: number
  title: string
  message: string
}

export const notificationsService = {
  send: (input: SendNotificationInput) =>
    api.post<NotificationResponse>('/notifications/send', input),
}
