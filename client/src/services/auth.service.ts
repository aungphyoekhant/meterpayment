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
  registrationKey: string
  password: string
}

export interface CreateManagedUserInput {
  name: string
  email: string
  phone?: string
  password: string
  role: 'MEMBER' | 'EMPLOYEE' | 'CASHIER'
}

export const authService = {
  login: (input: LoginInput) => api.post<LoginResponse>('/auth/login', input),

  register: (input: RegisterInput) =>
    api.post<RegisterResponse>('/auth/register', input),

  createManagedUser: (input: CreateManagedUserInput) =>
    api.post<RegisterResponse>('/auth/users', input),
}
