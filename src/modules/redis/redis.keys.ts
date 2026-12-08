import { PaginationDto } from 'src/common/dto/pagination.dto';

// Every field paginate() acts on belongs in the key, or two different result
// sets share a cache entry.
type PageQuery = Pick<
  PaginationDto,
  'page' | 'limit' | 'search' | 'searchField' | 'sortBy' | 'sortOrder'
>;

const pageSuffix = (q: PageQuery) =>
  `page:${q.page}:limit:${q.limit}` +
  `:search:${q.search ?? ''}:searchField:${q.searchField ?? ''}` +
  `:sortBy:${q.sortBy ?? ''}:sortOrder:${q.sortOrder ?? ''}`;

// Every Redis key is built here, one namespace object per entity, so two
// features cannot collide and invalidation cannot drift from key creation.
export const RedisKeys = {
  meters: {
    // Trailing colon: "meters:" must not match "metersX" later.
    allPrefix: 'meters:',
    byId: (id: number) => `meters:${id}`,
    activeListPrefix: 'meters:active:',
    activeList: (q: PageQuery) => `meters:active:${pageSuffix(q)}`,
  },
  readings: {
    allPrefix: 'readings:',
    byId: (id: number) => `readings:${id}`,
    listPrefix: 'readings:all:',
    list: (q: PageQuery) => `readings:all:${pageSuffix(q)}`,
  },
  bills: {
    allPrefix: 'bills:',
    byId: (id: number) => `bills:${id}`,
    listPrefix: 'bills:all:',
    list: (q: PageQuery) => `bills:all:${pageSuffix(q)}`,
  },
  // One counter per scope + subject, e.g. rate:login:user@example.com.
  rateLimit: (scope: string, subject: string | number) =>
    `rate:${scope}:${subject}`,
  // One lock per bill, so two payment attempts cannot both pass the checks.
  paymentLock: (billId: number) => `lock:payment:bill:${billId}`,
  // One lock per prepaid account, so two recharges cannot race the balance.
  accountLock: (accountId: number) => `lock:payment:account:${accountId}`,
  // One lock per employee, so two taps cannot both open an attendance session.
  attendanceLock: (userId: number) => `lock:attendance:user:${userId}`,
};
