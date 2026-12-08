import type { Meter } from '@/types'

export type MemberSession = Meter & { accessToken: string; canPayWithNfcWallet?: boolean }

const MEMBER_KEY = 'mp.member'

export function getMemberMeter(): MemberSession | null {
  const raw = localStorage.getItem(MEMBER_KEY)
  if (!raw) return null
  try {
    const session = JSON.parse(raw) as MemberSession | null
    return typeof session?.accessToken === 'string' ? session : null
  } catch {
    return null
  }
}

export function saveMemberMeter(meter: MemberSession): void {
  localStorage.setItem(MEMBER_KEY, JSON.stringify(meter))
}

export function clearMemberMeter(): void {
  localStorage.removeItem(MEMBER_KEY)
}
