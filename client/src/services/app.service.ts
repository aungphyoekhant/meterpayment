import { api } from './api'
import type { ApiEnvelope } from '@/types'

/**
 * `GET /` — the service banner. It sits behind the global JWT guard, so it
 * only answers for a signed-in caller.
 */
export const appService = {
  banner: () => api.get<ApiEnvelope<string>>('/'),
}
