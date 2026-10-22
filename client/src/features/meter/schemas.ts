import { z } from 'zod'

/** Mirror of the backend `CreateMeterDto`. */
export const meterSchema = z.object({
  meterNumber: z.string().min(1, 'Meter number is required'),
  memberName: z.string().min(1, 'Member name is required'),
  phone: z
    .string()
    .regex(/^09\d{6,10}$/, 'Enter a valid phone number (e.g. 09765336447)'),
  address: z.string().optional(),
})

export type MeterFormValues = z.infer<typeof meterSchema>
