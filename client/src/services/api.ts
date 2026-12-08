import { clearMemberMeter, getMemberMeter } from '@/features/member/session'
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
 * The response interceptor unwraps the Axios response once, leaving the
 * backend's ApiEnvelope available to service and feature layers.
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

function isMemberPortal() {
  const path = window.location.pathname
  return path === '/member' || path.startsWith('/member/')
}

// The owner and member sessions can coexist in the same browser.
api.interceptors.request.use((config) => {
  const token = isMemberPortal() ? getMemberMeter()?.accessToken : getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError) => {
    if (error.response?.status === 401 && isMemberPortal()) {
      clearMemberMeter()
      if (window.location.pathname !== '/member/login') {
        window.location.assign('/member/login')
      }
    } else if (error.response?.status === 401) {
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
