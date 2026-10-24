import { SortOrder } from 'src/common/dto/pagination.dto';
import { RedisKeys } from './redis.keys';

type MeterListQuery = Parameters<typeof RedisKeys.meters.activeList>[0];

const base: MeterListQuery = {
  page: 1,
  limit: 10,
  search: 'aung',
  searchField: 'memberName',
  sortBy: 'createdAt',
  sortOrder: SortOrder.ASC,
};

describe('RedisKeys', () => {
  it('returns the same key for the same query', () => {
    expect(RedisKeys.meters.activeList(base)).toBe(
      RedisKeys.meters.activeList({ ...base }),
    );
  });

  // Every field paginate() acts on must change the key, or one sort order
  // would serve the other's cached rows.
  it.each<[string, Partial<MeterListQuery>]>([
    ['page', { page: 2 }],
    ['limit', { limit: 20 }],
    ['search', { search: 'other' }],
    ['searchField', { searchField: 'phone' }],
    ['sortBy', { sortBy: 'memberName' }],
    ['sortOrder', { sortOrder: SortOrder.DESC }],
  ])('changes the key when %s changes', (_field, change) => {
    expect(RedisKeys.meters.activeList({ ...base, ...change })).not.toBe(
      RedisKeys.meters.activeList(base),
    );
  });

  it('keeps the invalidation prefix aligned with the keys it must clear', () => {
    expect(
      RedisKeys.meters
        .activeList(base)
        .startsWith(RedisKeys.meters.activeListPrefix),
    ).toBe(true);
  });
});
