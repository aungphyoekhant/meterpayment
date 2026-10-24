// Injection token lives apart from the module so RedisService and RedisModule
// do not import each other (a cycle would make this undefined at decorator time).
export const REDIS_CLIENT = 'REDIS_CLIENT';

// Cache TTLs in seconds, in one place, so every cached endpoint ages alike.
export const CACHE_TTL = {
  list: 300,
  entity: 300,
} as const;

// A payment lock only has to outlive one processing attempt. A crashed
// process releases it by expiry instead of blocking the bill forever.
export const PAYMENT_LOCK_TTL_SECONDS = 30;
