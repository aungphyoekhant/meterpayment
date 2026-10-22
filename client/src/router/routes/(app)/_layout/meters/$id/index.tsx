import { createFileRoute } from '@tanstack/react-router'

import { MeterDetail } from '@/features/meter/meter-detail'

export const Route = createFileRoute('/(app)/_layout/meters/$id/')({
  component: MeterDetail,
  head: () => ({ meta: [{ title: 'Meter detail · Meter Payment' }] }),
})
