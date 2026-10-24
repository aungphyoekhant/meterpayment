import { PaginationDto } from 'src/common/dto/pagination.dto';

const METERS_ACTIVE = 'meters:active';

type MeterListQuery = Pick<
  PaginationDto,
  'page' | 'limit' | 'search' | 'searchField' | 'sortBy' | 'sortOrder'
>;

// Every Redis key is built here, one namespace object per entity, so two
// features cannot collide and invalidation cannot drift from key creation.
export const RedisKeys = {
  meters: {
    // Trailing colon: "meters:active:" must not match "meters:activeX" later.
    activeListPrefix: `${METERS_ACTIVE}:`,
    // Every field paginate() acts on belongs in the key, or two different
    // result sets share a cache entry.
    activeList: (q: MeterListQuery) =>
      `${METERS_ACTIVE}:page:${q.page}:limit:${q.limit}` +
      `:search:${q.search ?? ''}:searchField:${q.searchField ?? ''}` +
      `:sortBy:${q.sortBy ?? ''}:sortOrder:${q.sortOrder ?? ''}`,
  },
  // Add a namespace as an entity starts caching, e.g.:
  // users: { byId: (id: number) => `users:${id}`, allPrefix: 'users:' },
};
