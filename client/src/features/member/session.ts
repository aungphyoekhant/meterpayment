import type { Meter } from '@/types'

const MEMBER_KEY = 'mp.member'

/**
 * The member session. `POST /meters/login` identifies a member by meter
 * number and phone and returns the meter record - there is no token, so the
 * session lives in localStorage.
 */
export function getMemberMeter(): Meter | null {
  const raw = localStorage.getItem(MEMBER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as Meter
  } catch {
    return null
  }
}

export function saveMemberMeter(meter: Meter): void {
  localStorage.setItem(MEMBER_KEY, JSON.stringify(meter))
}

export function clearMemberMeter(): void {
  localStorage.removeItem(MEMBER_KEY)
}
