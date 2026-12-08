// A double tap must not check someone in and straight back out.
export const ATTENDANCE_TAP_COOLDOWN_MS = 60_000;

// The lock only has to outlive one tap's processing.
export const ATTENDANCE_LOCK_TTL_SECONDS = 10;

// Business timezone is Asia/Yangon, UTC+06:30, no daylight saving.
export const YANGON_OFFSET_MINUTES = 390;
