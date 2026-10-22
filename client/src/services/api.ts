import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios'
import {
  clearSession,
  getToken,
  SESSION_EXPIRED_EVENT,
} from '@/features/auth/session'

/**
 * The response interceptor below unwraps the backend envelope, so `request<T>`
 * resolves to `T` instead of `AxiosResponse<T>`. Omit removes Axios' own
 * overloads so these declarations are the only ones TS sees.
 */
type EnvelopeUnwrappingClient = Omit<
  AxiosInstance,
  'get' | 'post' | 'put' | 'patch' | 'delete'
> & {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
}

/** Backend runs on :3000 in dev; override with VITE_API_BASE_URL. */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000',
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
}) as EnvelopeUnwrappingClient

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// The backend always answers with an envelope; hand callers `data` directly.
api.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      clearSession()
      // The app listens for this and navigates in place, so the page the
      // operator was on is not thrown away.
      if (!window.location.pathname.startsWith('/login')) {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
      }
    }
    return Promise.reject(error)
  },
)
