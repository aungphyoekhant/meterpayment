// A device assertion is only accepted within this window of server time, so a
// captured signed request cannot be replayed later.
export const DEVICE_ASSERTION_MAX_SKEW_MS = 60_000;

export const DEVICE_AUTH_RATE_LIMIT = 60;
export const DEVICE_AUTH_RATE_WINDOW_SECONDS = 60;
