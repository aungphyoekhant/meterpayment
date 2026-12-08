import { api } from './api'
import type { ApiEnvelope, ManagedUser } from '@/types'

export const usersService = {
  list: () => api.get<ApiEnvelope<ManagedUser[]>>('/auth/users'),
  get: (id: number) => api.get<ApiEnvelope<ManagedUser>>(`/auth/users/${id}`),
}
