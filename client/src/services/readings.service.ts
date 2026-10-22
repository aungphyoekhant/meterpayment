import { api } from './api'
import type {
  ReadingListResponse,
  ReadingResponse,
} from '@/types'

export interface CreateReadingInput {
  meterId: number
  /** Sent as a JSON number: the DTO is @IsNumber(). It comes back as a
   *  decimal string because the column is Decimal — see api-convention.md §4.3. */
  reading: number
  readingDate: string
}

export const readingsService = {
  list: (params?: Record<string, string | number | undefined>) =>
    api.get<ReadingListResponse>('/readings/all', { params }),

  get: (id: number) => api.get<ReadingResponse>(`/readings/${id}`),

  create: (input: CreateReadingInput) =>
    api.post<ReadingResponse>('/readings', input),

  remove: (id: number) => api.delete(`/readings/${id}`),
}
