# Architecture

System architecture overview, module boundaries, layers, and tech stack decisions.

> Status: **template**. `TODO:` items require team decisions.

---

## 1. System Overview

Pay Meter is a meter billing and payment system. Owners register meters, readings are recorded, bills are generated from readings, and payments are recorded against bills. Members receive notifications.

```
┌──────────────┐        HTTPS / WebSocket        ┌────────────────────────┐
│  Web Client  │  ───────────────────────────▶   │   NestJS API (3000)   │
│  Mobile App  │                                  │   ├─ HTTP Controllers  │
└──────────────┘                                  │   ├─ Guards            │
                                                  │   ├─ Pipes/Filters     │
                                                  │   └─ Interceptors      │
                                                  └───────┬────────────────┘
                                                          │
                        ┌─────────────────┬───────────────┼──────────────┐
                        ▼                 ▼               ▼              ▼
                 ┌────────────┐   ┌────────────┐   ┌──────────┐   ┌────────┐
                 │ PostgreSQL │   │   Redis    │   │ SeaweedFS │   │ Socket │
                 │  (Prisma)  │   │cache/limit │   │  files   │   │  .IO   │
                 └────────────┘   └────────────┘   └──────────┘   └────────┘
```

---

## 2. Tech Stack

| Layer | Choice | Rationale | Alternative considered |
|---|---|---|---|
| Runtime | Node.js + TypeScript (ES2023) | Strong typing on money/logic | JavaScript — rejected: no type safety at boundaries |
| Framework | NestJS 11 | DI, module boundaries, guards/pipes/interceptors fit the auth + envelope requirements | Express — rejected: no first-class DI or guard model |
| ORM | Prisma 7 | Typed client, explicit relations, `Decimal` support for money | TypeORM — rejected: weaker typing, less explicit relations |
| Database | PostgreSQL | Transactions, `Decimal`, `@@unique` constraints, enums | MySQL — rejected: `Decimal` handling and enum support weaker |
| Cache / limits | Redis (ioredis) | Shared rate-limit state across instances | In-memory — rejected: not shared across replicas |
| Object storage | SeaweedFS (S3-compatible API) | Receipts, QR images, Excel exports — self-hosted | AWS S3 — rejected: recurring cost, external dependency |
| Auth | Passport JWT + bcrypt | Stateless access tokens, standard claims | Sessions — rejected: does not fit mobile/SPA clients |
| Validation | class-validator / class-transformer | Declarative, works with Nest `ValidationPipe` | Manual — rejected: inconsistent, verbose |
| API docs | @nestjs/swagger + Scalar | OpenAPI generated from decorators, two UIs | Hand-written docs — rejected: drifts from code |
| Realtime | Socket.IO | Rooms, reconnection, fallback | SSE — rejected: unidirectional only, and room semantics matter |
| Validation lint | ESLint (type-checked) + Prettier | Catches unsafe promises/args | ESLint without type info — rejected: misses real bugs |
| Tests | Jest + Supertest | Fits Nest defaults | Vitest — rejected: no benefit for this stack |

---

## 3. Layers

```
┌──────────────────────────────────────────────────────────────┐
│ 1. Middleware       RequestIdMiddleware → LoggerMiddleware   │  request id, structured logs
├──────────────────────────────────────────────────────────────┤
│ 2. Guards           ThrottlerGuard → JwtAuthGuard →          │  rate limit, authenticate,
│                    RolesGuard                                │  authorize
├──────────────────────────────────────────────────────────────┤
│ 3. Pipes            ValidationPipe (global, whitelist+      │  shape + type validation
│                    transform)                                │
├──────────────────────────────────────────────────────────────┤
│ 4. Controller       HTTP only: route, DTO in, payload out    │  no business logic, no Prisma
├──────────────────────────────────────────────────────────────┤
│ 5. Service          Business rules, transactions, orchestration │  the only layer that talks to Prisma/Redis/S3
├──────────────────────────────────────────────────────────────┤
│ 6. Infrastructure   PrismaService, RedisModule, S3Service   │  shared clients
├──────────────────────────────────────────────────────────────┤
│ 7. Response         TransformInterceptor / HttpExceptionFilter │  envelope, error normalization
└──────────────────────────────────────────────────────────────┘
```

**Enforcement points**

| Boundary | Enforced by |
|---|---|
| Unauthenticated access | `JwtAuthGuard` registered as `APP_GUARD` — global default deny |
| Role check | `@Roles(...)` + `RolesGuard` (applied per route — *not* global) |
| Input validation | `ValidationPipe` with `whitelist: true, transform: true` |
| Rate limit | `ThrottlerGuard` with Redis storage — 10 req / 10 s |
| Security headers | `helmet` in `main.ts` |
| CORS | `app.enableCors` in `main.ts` |
| Response shape | `TransformInterceptor` (global) |
| Error shape | `HttpExceptionFilter` (global) |

---

## 4. Module Boundaries

| Module | Responsibility | Owns tables | Depends on |
|---|---|---|---|
| `auth` | register, login, JWT strategy, guards, roles | `User` | Prisma, Config |
| `meters` | meter CRUD, Excel import/export, member login | `Meter` | Prisma, S3, auth |
| `readings` | meter reading capture | `MeterReading` | Prisma |
| `bills` | bill generation from readings, scheduled cron | `Bill` | Prisma, readings |
| `payments` | record and approve payments | `Payment` | Prisma, S3 |
| `payment-account` | merchant accounts per payment method | `PaymentAccount` | Prisma, S3 |
| `notification` | notification records + Socket.IO push | `Notification` | Prisma, Socket.IO |
| `s3` | SeaweedFS S3-compatible client, upload/download, signed URLs | — | AWS SDK (v3) |
| `common/prisma` | Prisma client lifecycle | — | Prisma |
| `redis` | Redis client | — | ioredis |
| `common/*` | interceptors, filters, decorators, DTOs, middleware, utils | — | — |

### Boundary rules

1. **A module owns its tables.** Another module reaches a table through the owning module's service, not by importing Prisma directly. *Exception today:* `payments` and `bills` read `Meter` directly — decide whether to keep or introduce a `MetersService` facade.
2. **No circular imports.** Extract shared logic into `common/` or a third module.
3. **Shared infrastructure lives in `common/` or a dedicated module** (`PrismaService`, `S3Service`, Redis). Never instantiate a raw client inside a feature module.
4. **`common/` stays generic.** Domain-specific code does not go in `common/`.
5. **Cross-module calls use the module's exported service**, and the caller imports that module.

---

## 5. Request Lifecycle

```
1. RequestIdMiddleware assigns a request id → LoggerMiddleware logs method/url/duration
2. ThrottlerGuard checks Redis counter (10 / 10s) → 429 on exceed
3. JwtAuthGuard verifies Bearer token → 401 if invalid/absent (unless @Public)
4. RolesGuard checks @Roles metadata → 403 if role mismatch
5. ValidationPipe validates + strips DTO → 400 on failure
6. Controller delegates to Service
7. Service validates business rules, runs Prisma/Redis/S3 work, returns payload
8. TransformInterceptor wraps payload in the success envelope
   — on throw: HttpExceptionFilter renders the error envelope
```

---

## 6. Domain Flow

### 6.1 Meter registration

```
Owner (OWNER role)
  → POST /meters/create
  → Meter row created (status ACTIVE, role MEMBER)
  → member can log in with meterNumber + phone
```

### 6.2 Reading → Bill

```
Owner records reading (POST /readings)
  → MeterReading row (Decimal(12,3), unique per meter+readingDate)
  → Bill generated from reading (previousReading, currentReading, usage,
     unitPrice, amount) — via BillService or the scheduled cron
  → Bill status UNPAID, dueDate set
  → Notification pushed to the member
```

### 6.3 Payment

```
Member/Owner submits payment (POST /payments)
  → Payment row (PENDING) with receiptNumber + optional transactionImage (S3)
  → Owner approves (PATCH /payments/:id/approve) → status APPROVED, paidAt set
  → Bill status recalculated → UNPAID / PARTIAL / PAID / OVERDUE
```

> `TODO:` document the exact bill-status recomputation rules and the cron schedule.

---

## 7. Cross-Cutting Concerns

| Concern | Implementation | Notes |
|---|---|---|
| AuthN | `JwtAuthGuard` (global) + `JwtStrategy` | `Authorization: Bearer <token>` |
| AuthZ | `RolesGuard` + `@Roles(Role.OWNER)` | Applied per route, not global |
| Rate limiting | `ThrottlerGuard`, Redis storage | 10 requests / 10 s, all routes |
| Validation | global `ValidationPipe` | `whitelist: true`, `transform: true` |
| Errors | `HttpExceptionFilter` | Normalizes to the error envelope |
| Response | `TransformInterceptor` | Wraps every success payload |
| Logging | `LoggerMiddleware` | `TODO:` add structured JSON logging + log levels |
| Request id | `RequestIdMiddleware` | Propagates to logs |
| Scheduling | `@nestjs/schedule` + `BillCronService` | `TODO:` document cron expression |
| Realtime | `NotificationGateway` (Socket.IO) | `TODO:` socket authentication is not implemented |
| Money precision | Postgres `Decimal(12,2)` / `Decimal(12,3)` | Never JS `number` for money |

---

## 8. Background Jobs

| Job | Class | Schedule | Purpose |
|---|---|---|---|
| Bill generation | `BillCronService` | `TODO:` | Create bills from new readings |

> `TODO:` add a job table for any further scheduled work (overdue marking, receipt cleanup).

---

## 9. Key Decisions (ADR-style)

| # | Decision | Why | Trade-off |
|---|---|---|---|
| 1 | Global `JwtAuthGuard` with `@Public()` opt-out | Secure by default; a forgotten guard cannot leak a route | Every new route needs an explicit decision |
| 2 | Global `TransformInterceptor` envelope | One response shape everywhere; clients parse one structure | Controllers cannot return ad-hoc shapes (file export excepted) |
| 3 | Prisma over TypeORM | Type-safe relations, explicit `Decimal`, readable schema | Extra codegen step; `generated/` must not be edited |
| 4 | Redis-backed throttling | Correct limits across multiple instances | Redis is now a hard dependency |
| 5 | `Decimal` for money | Exact arithmetic for billing | Requires `Prisma.Decimal` in code; not JSON-serializable by default — `TODO:` confirm the serialization strategy in the API layer |
| 6 | `PUT` for full update, `PATCH` for partial | Correct HTTP semantics | Two update styles coexist in the codebase |

---

## 10. Deployment Topology

```
                    ┌─────────────────────────┐
   Internet  ─────▶ │ Reverse proxy / LB      │
                    │ (TLS termination)       │
                    └───────────┬─────────────┘
                                │
                    ┌───────────▼─────────────┐
                    │ NestJS app (1..N replicas)│
                    └─────┬──────────┬──────────┘
                          │          │
              ┌───────────▼──┐  ┌────▼─────────────┐
              │  PostgreSQL  │  │ Redis + SeaweedFS  │
              └──────────────┘  └──────────────────┘
```

- Stateless app instances (JWT, not sessions) — horizontal scaling works.
- `TODO:` container image, CI pipeline, migration run strategy, observability (logs/metrics/traces).

---

## 11. Open Items

- [ ] Decide whether `main.ts` sets a global `/api/v1` prefix (all Swagger examples assume it; no prefix is currently set).
- [ ] Resolve the direct-Prisma cross-module reads (`payments` → `Meter`, `bills` → `Meter`).
- [ ] Add socket authentication for Socket.IO.
- [ ] Confirm how `Decimal` values are serialized to JSON.
- [ ] Define CI pipeline, migration deployment strategy, and observability.
- [ ] Add a decision log file (`docs/adr/`) as decisions accumulate.
