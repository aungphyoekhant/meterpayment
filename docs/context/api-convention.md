# API Convention

REST standards, error formats, HTTP status codes, and naming conventions for the Pay Meter API.

> Status: **template**. Sections marked `TODO:` need domain decisions before the API is frozen.
> Related: [`route.md`](./route.md) · [`auth.md`](./auth.md) · [`data-model.md`](./data-model.md)

---

## 1. Protocol & Style

| Item | Convention |
|---|---|
| Style | REST over JSON |
| Content type | `application/json; charset=utf-8` (except file download/upload) |
| Base URL | `TODO:` e.g. `https://api.example.com/api/v1` |
| Versioning | `TODO:` URL prefix (`/api/v1`) vs header (`Accept-Version`). Prefer URL prefix. |
| Docs | Swagger UI `/api-doc`, Scalar `/reference` |
| Trailing slash | Never. `/meters` ≠ `/meters/` |
| Casing | All lowercase, hyphenated path segments: `/payment-account` |
| Pluralization | Collection segments are plural (`meters`, `bills`, `payments`) |
| GraphQL | Not used. If a GraphQL layer is added, document it here separately. |

---

## 2. Response Envelope

Every response — success or error — uses the same envelope. It is applied globally by `TransformInterceptor` (`src/common/interceptor/transform.interceptor.ts`) and `HttpExceptionFilter` (`src/common/filters/http-exception.filter.ts`).

### 2.1 Success (single resource)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Meter created successfully",
  "data": {
    "id": 1,
    "meterNumber": "MT-0001"
  },
  "timestamp": "2026-09-08T02:00:30.521Z",
  "url": "/meters/create"
}
```

### 2.2 Success (paginated list)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Meters retrieved successfully",
  "data": {
    "data": [ { "id": 1 } ],
    "meta": {
      "total": 42,
      "page": 1,
      "limit": 10,
      "totalPages": 5,
      "hasNextPage": true,
      "hasPreviousPage": false
    }
  },
  "timestamp": "2026-09-08T02:00:30.521Z",
  "url": "/meters/all"
}
```

### 2.3 Error

```json
{
  "success": false,
  "statusCode": 400,
  "message": "User already exists",
  "timestamp": "2026-09-08T02:00:30.521Z"
}
```

### 2.4 Envelope rules

| Rule | Detail |
|---|---|
| `success` | `true` / `false`. Always present. |
| `statusCode` | Mirrors the HTTP status code. |
| `message` | Human-readable, single string. Never an array. |
| `data` | Absent on errors. Present on success (may be `null`). |
| `timestamp` | ISO-8601 UTC. |
| `url` | Request path. Present on success only. |
| `meta` | Only for paginated responses, inside `data`. |

Controllers **return the payload only**. Never hand-build `{ success, data }`.

---

## 3. HTTP Status Codes

| Code | Meaning | When to use |
|---|---|---|
| `200 OK` | Success | GET, PUT, PATCH, DELETE, action endpoints (approve, export) |
| `201 Created` | Resource created | POST that creates a resource |
| `204 No Content` | Success, no body | DELETE when nothing is returned. *(Not currently used — decide and standardize.)* |
| `400 Bad Request` | Invalid input | Validation failure, business-rule rejection, malformed body |
| `401 Unauthorized` | Not authenticated | Missing/invalid/expired JWT |
| `403 Forbidden` | Authenticated but not allowed | Role check failed |
| `404 Not Found` | Resource does not exist | `findUnique` returned null |
| `409 Conflict` | State conflict | Duplicate unique field, illegal state transition |
| `422 Unprocessable Entity` | Semantically invalid | Reserved for domain-rule violations if 400 is reserved for shape errors |
| `429 Too Many Requests` | Rate limited | Throttler guard triggered |
| `500 Internal Server Error` | Unhandled exception | Anything uncaught — the filter masks internals |
| `503 Service Unavailable` | Dependency down | DB or Redis unreachable |

**Rules**


- `POST` create → `201`. Everything else → `200` unless the operation genuinely returns nothing.
- A missing resource is `404`, never `200` with `data: null`.
- A failed role check is `403`, never `401`.
- Business-rule violations are `400` (or `422` if we adopt the split).
- Never leak stack traces, SQL, or internal messages in an error body.
- Object storage failures currently surface as `500` (see `S3Service`); they are a configuration or dependency fault, not a client error.

---

## 4. Request Conventions

### 4.1 Query parameters

| Parameter | Type | Default | Rules |
|---|---|---|---|
| `page` | int | `1` | ≥ 1 |
| `limit` | int | `10` | 1–100 |
| `search` | string | — | Trimmed; requires `searchField` |
| `searchField` | string | — | Whitelisted column name (see below) |
| `sortBy` | string | — | Whitelisted column name |
| `sortOrder` | `asc` \| `desc` | `asc` | Enum |

Implemented by `PaginationDto` (`src/common/dto/pagination.dto.ts`) and `paginate()` (`src/common/utils/paginate.util.ts`).

> **Security rule:** `searchField` and `sortBy` come from the client. `paginate()` currently interpolates them straight into the Prisma `where`/`orderBy`. Each endpoint must whitelist allowed columns before passing the DTO through, or a client can sort/filter on any column (including `password`). `TODO:` implement a shared whitelist helper.

### 4.2 Request body

- `Content-Type: application/json`.
- Bodies are validated by the global `ValidationPipe` (`whitelist: true`, `transform: true`).
- Unknown properties are stripped silently. Required fields must be present.
- Every request DTO uses `class-validator` decorators: `@IsString()`, `@IsInt()`, `@IsOptional()`, `@IsEmail()`, etc.
- Dates: ISO-8601 strings. Money and readings: `Decimal`, documented in `data-model.md`.

### 4.3 Numeric serialization

Prisma `Decimal` columns (`amount`, `unitPrice`, `usage`, `previousReading`, `currentReading`, `reading`) are serialized by `Prisma.Decimal.toJSON()` as **strings**, not numbers. A response DTO for a field that is returned as a raw Prisma row must therefore declare `type: 'string'` with a string example (`'1851.85'`). Endpoints whose service converts the value with `Number(...)` first return a number instead.

**Known inconsistency:** some services explicitly convert with `Number(...)` before returning, so the same field can be a number on one endpoint and a string on another.

| Endpoint | Decimal fields returned as |
|---|---|
| `POST /bills` | number — the service converts with `Number()` |
| `GET /bills/:id`, `GET /bills/all` | string — raw Prisma row |
| `GET /payments*`, `POST /payments`, `PATCH /payments/:id/approve` | string — raw Prisma row |
| `GET /readings*`, `POST /readings` | string — raw Prisma row |
| `GET /payments/total`, `GET /payments/meter/:id/total` | number — the service aggregates with `Number()` |

`TODO:` decide whether the read endpoints should convert to numbers for a uniform contract. The DTOs document the current behaviour exactly; changing it is a breaking API change.

### 4.4 Idempotency & verbs

| Operation | Method | Path shape |
|---|---|---|
| List | `GET` | `/resource/all` or `/resource` |
| Read one | `GET` | `/resource/:id` |
| Create | `POST` | `/resource` or `/resource/create` |
| Replace | `PUT` | `/resource/:id` |
| Partial update | `PATCH` | `/resource/:id` |
| Delete | `DELETE` | `/resource/:id` |
| Action | `POST` | `/resource/:id/approve` |

`PUT` vs `PATCH`: `PUT` sends the full representation; `PATCH` sends only changed fields. Both are used in the codebase — keep the distinction meaningful.

---

## 5. Naming Conventions

### 5.1 Path segments

- Lowercase, kebab-case for multi-word segments: `/payment-account`.
- Never use camelCase or snake_case in URLs.
- `:id` is the path-parameter convention for primary keys.
- Nested resources use at most one level: `/payments/meter/:id/total`.
- Action sub-resources are verbs in kebab-case: `/:id/approve`.

### 5.2 JSON field names

- `camelCase` for request and response bodies: `meterNumber`, `receiptNumber`, `createdAt`.
- Database/Prisma columns are `camelCase` as well (Prisma default) — keep the mapping trivial.
- Enum values are `UPPER_SNAKE_CASE` (Prisma enums: `UNPAID`, `APPROVED`).

### 5.3 Code identifiers

| Item | Convention | Example |
|---|---|---|
| File | kebab-case | `bill-cron.service.ts` |
| Class | PascalCase + role suffix | `BillsService`, `JwtAuthGuard` |
| DTO | PascalCase + role suffix | `CreateBillDto`, `BillResponseDto` |
| Controller | PascalCase + `Controller` | `MetersController` |
| Module | PascalCase + `Module` | `MetersModule` |
| Function/variable | camelCase | `getMeters`, `currentUser` |
| Constant | UPPER_SNAKE_CASE | `IS_PUBLIC_KEY`, `ROLES_KEY` |
| Enum member | UPPER_SNAKE_CASE | `BillStatus.OVERDUE` |

---

## 6. Pagination

All list endpoints must use `PaginationDto` + `paginate()`.

**Query:** `?page=1&limit=10&search=foo&searchField=meterNumber&sortBy=createdAt&sortOrder=desc`

**Response:** `data.data[]` holds the items, `data.meta` holds the counters.

| Meta field | Type | Meaning |
|---|---|---|
| `total` | int | Total matching records |
| `page` | int | Current page |
| `limit` | int | Page size |
| `totalPages` | int | `ceil(total / limit)` |
| `hasNextPage` | bool | `page < totalPages` |
| `hasPreviousPage` | bool | `page > 1` |

---

## 7. Error Handling

### 7.1 Throwing from services

Use Nest's built-in HTTP exceptions — they are caught by `HttpExceptionFilter` and normalized automatically.

```ts
throw new NotFoundException('Bill not found');
throw new BadRequestException('User already exists');
throw new ForbiddenException('Only the owner can approve a payment');
throw new ConflictException('Meter number already in use');
```

### 7.2 Validation errors

`ValidationPipe` produces a `400` with an array of messages; the filter returns the **first** message only.

```json
{ "success": false, "statusCode": 400, "message": "email must be an email", "timestamp": "..." }
```

### 7.3 Unhandled errors

The filter catches everything (`@Catch()`) and returns a generic `500` with no internal detail. Stack traces stay in the server logs.

### 7.4 Error message style

- Sentence case, no trailing period: `"Bill not found"`.
- Never contain user input, SQL, or internal identifiers.
- Consistent vocabulary: `not found`, `already exists`, `is required`, `is invalid`.

---

## 8. Swagger Annotations

Every route must document its response.

| Decorator | Use for |
|---|---|
| `@ApiSingleResponse(msg, Dto, path, status?)` | Single object response |
| `@ApiPaginatedResponse(msg, Dto, path)` | `{ data: [], meta: {} }` |
| `@ApiListResponse(msg, Dto, path)` | `{ data: [] }` without meta |
| `@ApiInterceptedResponse(status, msg, schema)` | Custom status codes |
| `@ResponseMessage("...")` | Sets the envelope `message` |
| `@ApiQuery({ type: PaginationDto })` | Document pagination params |
| `@ApiProperty` / `@ApiPropertyOptional` | On DTO fields |

DTO classes are registered with `@ApiExtraModels` automatically by the helpers, so `getSchemaPath` resolves.

---

## 9. File Upload / Download

| Rule | Value |
|---|---|
| Multipart field name | `file` |
| Max size | 5 MB (`MaxFileSizeValidator`, meter Excel import) |
| Mime types | `TODO:` allow-list per endpoint |
| Storage | S3 via `S3Service`; store the key, not the URL |
| Download | `Content-Type` + `Content-Disposition: attachment; filename="..."` |
| Excel export content type | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |

---

## 10. Realtime (Socket.IO)

Notifications are pushed over Socket.IO.

| Item | Convention |
|---|---|
| Namespace | `TODO:` default `/` |
| Event names | `TODO:` e.g. `notification:new`, `notification:read` |
| Auth on socket | `TODO:` handshake token verification — currently unverified. **Open security item.** |
| Room strategy | `TODO:` per-meter room (`meter:{id}`) vs per-user |

---

## 11. Open Items

- [ ] Map Prisma errors to status codes. A foreign-key violation (for example posting a reading against a `meterId` that does not exist) currently surfaces as an unhandled `500` instead of `400`/`404`. `Prisma.PrismaClientKnownRequestError` codes `P2002` (unique), `P2003` (foreign key) and `P2025` (not found) should be translated in `HttpExceptionFilter`.
- [ ] Decide the base path and whether `/api/v1` is applied globally (`main.ts` currently sets no global prefix, but every Swagger example says `/api/v1/...`).
- [ ] Adopt `204` for deletes or standardize on `200` with a message.
- [ ] Decide `400` vs `422` for business-rule violations.
- [ ] Add a shared whitelist for `sortBy` / `searchField`.
- [ ] Define Socket.IO event names and socket authentication.
- [ ] Define the error-code system (`code: "METER_NOT_FOUND"`) if machine-readable errors are needed.
