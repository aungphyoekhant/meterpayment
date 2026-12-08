import { PaginationDto } from '../dto/pagination.dto';

export async function paginate(model: any, dto: PaginationDto, args: any = {}) {
  const page = Number(dto?.page) || 1;
  const limit = Number(dto?.limit) || 10;
  const skip = (page - 1) * limit;

  // Soft-delete aware: never return soft-deleted rows by default.
  let where: any = { deletedAt: null, ...(args.where || {}) };

  if (dto?.search && dto?.searchField) {
    where = {
      ...where,
      [dto.searchField]: {
        contains: dto.search,
        mode: 'insensitive',
      },
    };
  }

  let orderBy = args.orderBy;
  if (dto?.sortBy && dto?.sortOrder) {
    orderBy = {
      ...orderBy,
      [dto.sortBy]: dto.sortOrder,
    };
  }

  const [data, total] = await Promise.all([
    model.findMany({
      ...args,
      where,
      orderBy,
      skip: Number(skip),
      take: Number(limit),
    }),
    model.count({
      where,
    }),
  ]);

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    },
  };
}
