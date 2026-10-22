/** Response envelope produced by the backend TransformInterceptor. */
export interface ApiEnvelope<T> {
  success: boolean
  statusCode: number
  message: string
  data: T
  timestamp: string
  url: string
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

/** `GET /resource` and `GET /resource/all` list payloads. */
export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
}

export type SortOrder = 'asc' | 'desc'

export interface PaginationParams {
  page?: number
  limit?: number
  search?: string
  searchField?: string
  sortBy?: string
  sortOrder?: SortOrder
}
