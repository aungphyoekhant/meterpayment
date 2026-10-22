import { api } from './api'
import type { LoginResponse, RegisterResponse } from '@/types'

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  name: string
  email: string
  phone?: string
  password: string
}

export const authService = {
  login: (input: LoginInput) => api.post<LoginResponse>('/auth/login', input),

  register: (input: RegisterInput) =>
    api.post<RegisterResponse>('/auth/register', input),
}
