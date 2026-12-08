import { z } from 'zod'

/**
 * Mirror of the backend `LoginDto` (class-validator).
 * The backend rejects unknown fields, so the schema stays strict.
 */
export const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginFormValues = z.infer<typeof loginSchema>

/** Mirror of the backend `RegisterDto`. Password length is server-enforced. */
export const registerSchema = z
  .object({
    name: z.string().min(1, 'Name is required'),
    email: z.email('Enter a valid email address'),
    phone: z
      .string()
      .regex(/^09\d{6,10}$/, 'Enter a valid phone number (e.g. 09765336447)')
      .optional()
      .or(z.literal('')),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
    registrationKey: z.string().min(1, 'Registration key is required'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type RegisterFormValues = z.infer<typeof registerSchema>
