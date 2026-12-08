import { api } from './api'
import type { NfcDeviceListResponse } from '@/types'

export const devicesService = {
  list: (params?: { limit?: number; page?: number }) =>
    api.get<NfcDeviceListResponse>('/devices', { params }),
}
