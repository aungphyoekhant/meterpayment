import { AxiosError } from 'axios'

export class ApiError extends Error {
  status?: number
  errors?: Record<string, string[] | string>

  constructor(message: string, status?: number, errors?: Record<string, string[] | string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }

  static from(error: unknown): string {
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

    if (axiosError?.code === 'ECONNABORTED') return 'The request timed out. Please try again.'

    return 'Something went wrong. Please try again.'
  }
}
