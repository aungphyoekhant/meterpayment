import { AxiosError } from 'axios'

/** Human-readable message for any thrown value, preferring the server's. */
export function errorMessage(error: unknown): string {
  const axiosError = error as AxiosError
  const status = axiosError?.response?.status
  const data = axiosError?.response?.data as
    | { message?: string | string[]; error?: string }
    | undefined

  if (Array.isArray(data?.message)) return data.message.join(', ')
  if (typeof data?.message === 'string' && data.message) return data.message
  if (typeof data?.error === 'string') return data.error

  if (status === 429) return 'Too many requests. Please slow down and try again.'
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to do this.'
  if (status === 404) return 'Not found.'

  if (axiosError?.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
  if (axiosError?.message === 'Network Error') {
    return 'Cannot reach the server. Check your connection and try again.'
  }

  return 'Something went wrong. Please try again.'
}

/** HTTP status of a failed request, when there was one. */
export function errorStatus(error: unknown): number | undefined {
  return (error as AxiosError)?.response?.status
}

/** True when the request failed for a reason a retry will not fix. */
export function isClientError(error: unknown): boolean {
  const status = errorStatus(error)
  return status !== undefined && status < 500
}
