import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';

export function ApiInterceptedResponse(
  statusCode: HttpStatus,
  description: string,
  dataSchema?: any,
) {
  const baseResponse = {
    success: { type: 'boolean', example: true },
    statusCode: { type: 'number', example: statusCode },
    message: { type: 'string', example: 'Operation successful' },
    timestamp: { type: 'string', example: '2026-09-08T07:11:13.127Z' },
    url: { type: 'string', example: '/api/v1/endpoint' },
  };

  return applyDecorators(
    ApiResponse({
      status: statusCode,
      description,
      schema: {
        type: 'object',
        properties: {
          ...baseResponse,
          data: dataSchema || { type: 'object' },
        },
      },
    }),
  );
}

export function ApiPaginatedResponse(
  description: string,
  itemSchema: any,
  pathExample: string = '/api/v1/endpoint',
) {
  const isClass = typeof itemSchema === 'function';

  return applyDecorators(
    ...(isClass ? [ApiExtraModels(itemSchema)] : []),
    ApiResponse({
      status: HttpStatus.OK,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'number', example: 200 },
          message: { type: 'string', example: description },
          data: {
            type: 'object',
            properties: {
              source: {
                type: 'string',
                description:
                  'Where the page was served from, when the endpoint caches',
                enum: ['database', 'redis_cache'],
                example: 'database',
              },
              data: {
                type: 'array',
                items: isClass
                  ? { $ref: getSchemaPath(itemSchema) }
                  : itemSchema,
              },
              meta: {
                type: 'object',
                properties: {
                  total: { type: 'number', example: 1 },
                  page: { type: 'number', example: 1 },
                  limit: { type: 'number', example: 10 },
                  totalPages: { type: 'number', example: 1 },
                  hasNextPage: { type: 'boolean', example: false },
                  hasPreviousPage: { type: 'boolean', example: false },
                },
              },
            },
          },
          timestamp: { type: 'string', example: '2026-09-08T07:11:13.127Z' },
          url: { type: 'string', example: pathExample },
        },
      },
    }),
  );
}

export function ApiListResponse(
  description: string,
  itemSchema: any,
  pathExample: string = '/api/v1/endpoint',
) {
  const isClass = typeof itemSchema === 'function';

  return applyDecorators(
    ...(isClass ? [ApiExtraModels(itemSchema)] : []),
    ApiResponse({
      status: HttpStatus.OK,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'number', example: 200 },
          message: { type: 'string', example: description },
          data: {
            type: 'array',
            items: isClass ? { $ref: getSchemaPath(itemSchema) } : itemSchema,
          },
          timestamp: { type: 'string', example: '2026-09-08T07:11:13.127Z' },
          url: { type: 'string', example: pathExample },
        },
      },
    }),
  );
}

export function ApiSingleResponse(
  description: string,
  itemSchema: any,
  pathExample: string = '/api/v1/endpoint',
  statusCode: HttpStatus = HttpStatus.OK,
) {
  const isClass = typeof itemSchema === 'function';

  return applyDecorators(
    ...(isClass ? [ApiExtraModels(itemSchema)] : []),
    ApiResponse({
      status: statusCode,
      description,
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'number', example: statusCode },
          message: { type: 'string', example: description },
          data: isClass ? { $ref: getSchemaPath(itemSchema) } : itemSchema,
          timestamp: { type: 'string', example: '2026-09-08T07:11:13.127Z' },
          url: { type: 'string', example: pathExample },
        },
      },
    }),
  );
}
