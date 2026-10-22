import { createFileRoute } from '@tanstack/react-router'

import { MeterBills } from '@/features/bills/meter-bills'

export const Route = createFileRoute('/(app)/_layout/meters/$id/bills')({
  component: MeterBills,
  head: () => ({ meta: [{ title: 'Meter bills · Meter Payment' }] }),
})
