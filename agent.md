# Agent Guidelines

Rules, tool usage, and coding conventions for any AI coding agent working in this repository.

This file is the **agent-agnostic** contract. Tool-specific setup lives in `claude.md`.

---

## 1. Project Snapshot

| Item | Value |
|---|---|
| Project | `meterpayment` — meter billing & payment system |
| Language | TypeScript (ES2023, CommonJS) |
| Framework | NestJS 11 |
| ORM | Prisma 7 (client output → `generated/prisma`) |
| Database | PostgreSQL |
| Cache / realtime | Redis (throttler storage, cache), Socket.IO (notifications) |
| Object storage | SeaweedFS, S3-compatible API (receipts, QR images, exports) |
| Auth | Passport JWT (`@nestjs/jwt` + `@nestjs/passport`), bcrypt |
| API docs | Swagger (`@nestjs/swagger`) at `/api-doc`, Scalar at `/reference` |
| Validation | `class-validator` + `class-transformer` via global `ValidationPipe` |
| Lint / format | ESLint (typescript-eslint, type-checked) + Prettier (single quotes, trailing commas) |

> `TODO:` Update this table when the stack changes. It is the first thing an agent should read.

---

## 2. Setup & Commands

```bash
npm install
npm run dev            # watch mode (nest start --watch)
npm run build          # nest build
npm run start          # run once
npm run start:prod     # node dist/main
npm run lint           # eslint --fix over src, test
npm run format         # prettier --write
npm test               # jest unit tests (rootDir = src)
npm run test:e2e       # Node test runner, real Nest routes with test doubles
npm run test:cov       # coverage report
npm run generate       # prisma generate
npm run migrate        # prisma migrate dev
npm run reset          # prisma migrate reset  (destructive)
npm run db             # prisma studio
```

Local infra: `docker-compose.yml` (PostgreSQL only). Redis and SeaweedFS run externally.

### Environment

All config via `process.env`, read through `ConfigService` (`@nestjs/config`, `isGlobal: true`).

| Variable | Purpose | Required |
|---|---|---|
| `PORT` | HTTP port (default `3000`) | no |
| `DATABASE_URL` | PostgreSQL connection string | yes |
| `REDIS_HOST` / `REDIS_PORT` | Redis endpoint | yes |
| `REDIS_DB` | Redis logical database index (default `0`) | no |
| `JWT_ACCESS_SECRET` | Access token signing secret | yes |
| `JWT_REFRESH_SECRET` | Refresh token signing secret | yes |
| `JWT_REFRESH_EXPIRATION` | Refresh TTL (default `7d`) | no |
| SEAWEEDFS_* vars | Endpoint, access/secret key, region, bucket | yes (for uploads) |

Never hardcode secrets, keys, or URLs. Never commit `.env`.

---

## 3. Repository Layout

```
src/
├── main.ts                  # bootstrap: helmet, cors, global pipes/filters/interceptors, swagger
├── app.module.ts            # root module, global guards, middleware, throttler
├── common/                  # cross-cutting: prisma, decorators, dto, filters, interceptor, middleware, utils
├── config/                  # typed config (e.g. s3.config.ts)
├── modules/
│   ├── auth/                # register, login, JWT strategy, guards, roles
│   ├── meters/              # meter entities + excel import/export + member login
│   ├── readings/            # meter readings
│   ├── bills/               # bill generation + cron
│   ├── payments/            # payment records
│   ├── payment-account/     # merchant accounts per payment method
│   ├── notification/        # notifications + Socket.IO gateway
│   ├── redis/               # global RedisService, RateLimiterService, key registry
│   └── s3/                  # SeaweedFS (S3-compatible) upload/download
└── types/                   # ambient type declarations
prisma/schema/                # multi-file schema: one .prisma per domain
generated/prisma/           # generated client (do not edit)
docs/context/               # this documentation set
```

### Module anatomy (every feature module)

```
modules/<feature>/
├── <feature>.module.ts
├── <feature>.controller.ts   # HTTP layer only
├── <feature>.service.ts      # business logic + Prisma access
├── dto/                      # request/response DTOs
└── <feature>.spec.ts         # unit tests (optional but expected)
```

---

## 4. Layering Rules (hard boundaries)

```
HTTP request
  → Middleware (request-id, logger)
  → ThrottlerGuard → JwtAuthGuard → RolesGuard
  → ValidationPipe (global)
  → Controller (parse + delegate, zero business logic)
  → Service (business rules, transactions, Prisma)
  → Prisma → PostgreSQL
  → TransformInterceptor (wraps payload)
```

- **Controllers never touch Prisma.** No `prisma` import in a controller.
- **Services never import `Request`/`Response` from express**, except where raw file streaming is explicitly required (e.g. `exportMetersToExcel`).
- **DTOs never contain Prisma types** in a request body; define separate request/response DTOs so the API contract does not leak the schema.
- **No cross-module service imports without importing that module** into your own module's `imports` array. The one exception is a `@Global()` module (`RedisModule`): import it once in `AppModule`, then inject its exported services anywhere without importing it again.
- **No circular dependencies.** If two modules need each other, extract the shared piece into `common/` or a third module.

---

## 5. Code Style Rules

- **Formatting is Prettier's job.** Single quotes, trailing commas, `endLine: auto`. Run `npm run format` before committing.
- **ESLint is type-aware** (`recommendedTypeChecked`). Avoid `any`; the rule is off but do not use it as an escape hatch.
- **Imports**: group as external → internal → relative, separated by blank lines. Use relative imports within a module (`./dto/create-meter.dto`), `src/...` for cross-module (`src/common/dto/pagination.dto`).
- **Naming**:
  - Files: `kebab-case.ts` (`bill-cron.service.ts`, `jwt-auth.guard.ts`).
  - Classes: `PascalCase`. DTO classes: `CreateBillDto`, `UpdateBillDto`, `BillResponseDto`.
  - Variables/functions: `camelCase`; constants: `UPPER_SNAKE_CASE`.
  - Prisma models: `PascalCase` singular (`Bill`, `MeterReading`).
- **Comments**: explain *why*, not *what*. No commented-out code, no TODO without an owner.
- **No `console.log`** — use `Logger` from `@nestjs/common`.
- **Type everything explicitly** at module boundaries (DTO fields, service return types).

### Money and decimals

Money is `Decimal` in Postgres (`@db.Decimal(12, 2)` for amounts, `(12, 3)` for readings). Never use JS `number` for money arithmetic — use `Prisma.Decimal` and round explicitly.

---

## 6. Data Access Rules

- Prisma client is injected via `PrismaService` (`src/common/prisma/prisma.service.ts`), never instantiated directly.
- Enums live in `prisma/schema/` (in the file of the domain that owns them) and are imported from `generated/prisma/enums` — never re-declared as string unions in TypeScript.
- Multi-write operations that must succeed together use `prisma.$transaction([...])` or an interactive transaction.
- **Schema changes require a migration**: edit the model file in `prisma/schema/` → `npm run migrate` → `npm run generate`.
- **Never edit `generated/prisma/`** by hand.
- Money/reading precision must match the column type; adding a column changes the migration, not the code that reads it.

---

## 7. API Conventions (summary)

Full detail in `docs/context/api-convention.md`.

- Response envelope is applied globally by `TransformInterceptor`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Meter created successfully",
  "data": {},
  "timestamp": "2026-09-08T02:00:30.521Z",
  "url": "/meters/create"
}
```

- Errors are applied globally by `HttpExceptionFilter`:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "User already exists",
  "timestamp": "2026-09-08T02:00:30.521Z"
}
```

- **Controllers return the payload only** (e.g. the DTO), never `{ success, data }` by hand — the interceptor wraps it.
- Use `@ResponseMessage("...")` for the human-readable message, and `@ApiSingleResponse` / `@ApiPaginatedResponse` / `@ApiListResponse` for Swagger schema.
- Pagination goes through `PaginationDto` + the `paginate()` util (`src/common/utils/paginate.util.ts`), returning `{ data, meta }`.
- Validation errors are auto-handled by `ValidationPipe` with `whitelist: true, transform: true`.

---

## 8. Auth & Security Rules

Full detail in `docs/context/auth.md`.

- **All routes are protected by default.** `JwtAuthGuard` is registered globally via `APP_GUARD`. Opt out with `@Public()`.
- Role checks use `@Roles(Role.OWNER)` + `RolesGuard`. Roles come from the Prisma `Role` enum.
- Passwords are bcrypt-hashed (cost 10). Never log, return, or store plaintext passwords.
- Access token is sent as `Authorization: Bearer <token>`. Refresh token is stored on the `User` row.
- Never expose `password` or `refreshToken` in a response DTO.
- Rate limiting is global: 10 requests / 10s, Redis-backed.
- `helmet` and CORS are configured in `main.ts`. Do not weaken them without a reason.
- Uploaded files are validated by `ParseFilePipe` + `MaxFileSizeValidator` (5 MB for Excel import). Always validate.

---

## 9. Tool Usage Rules for Agents

**Before editing**

1. Read the target file and its callers: `grep` for the symbol you are changing.
2. Read the relevant part of `docs/context/` — the domain rules are written there.
3. Check `prisma/schema/` before assuming field names, types, or relations.

**While editing**

1. One concern per change. Do not refactor adjacent code "while you're there".
2. Match the surrounding style exactly — this codebase has a consistent shape (constructor injection, `readonly`, DTO classes with `@ApiProperty`).
3. New endpoints need: DTO → service method → controller route → Swagger annotations → `ResponseMessage`.
4. New tables/columns need: schema change → migration → `generate` → regenerate nothing else by hand.
5. Add or update a `.spec.ts` next to the file you changed when you add non-trivial logic.

**Before declaring done**

1. `npm run build` — must pass.
2. `npm run lint` — must pass.
3. `npm test` — must pass.
4. If you changed an API contract, update `docs/context/api-convention.md` / `route.md` in the same change.
5. If you changed the data model, update `docs/context/data-model.md` and the schema.

**Do not**

- Do not run `npm run reset` (destroys data) or `git push` without explicit instruction.
- Do not add a dependency for a few lines of code.
- Do not create a parallel implementation of something that already exists in `common/` — reuse `paginate`, `TransformInterceptor`, `HttpExceptionFilter`, the `Prisma`/`Redis`/`S3` modules.
- Do not leave a stub, `TODO`, or empty method as "will do later" without telling the user.

---

## 10. Definition of Done

- [ ] `npm run build` passes
- [ ] `npm run lint` passes
- [ ] `npm test` passes (new logic covered)
- [ ] Swagger annotations present and correct
- [ ] Validation present on every request DTO
- [ ] Authorization (role / public) decided for every new route
- [ ] Docs in `docs/context/` updated if the contract changed
- [ ] No secrets, no debug logs, no commented-out code

---

## 11. Documentation Map

| File | Covers |
|---|---|
| `agent.md` | This file — global agent rules |
| `claude.md` | Claude Code specific setup and workflows |
| `docs/context/architecture.md` | System design, layers, module boundaries, tech decisions |
| `docs/context/api-convention.md` | REST standards, error formats, status codes, naming |
| `docs/context/route.md` | Route table and URL mapping |
| `docs/context/auth.md` | Auth flow, tokens, roles, security |
| `docs/context/data-model.md` | Schema, relations, enums, validation rules |
