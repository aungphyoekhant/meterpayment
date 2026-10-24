// Injection token lives apart from the module so RedisService and RedisModule
// do not import each other (a cycle would make this undefined at decorator time).
export const REDIS_CLIENT = 'REDIS_CLIENT';
