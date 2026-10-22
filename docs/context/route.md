# Route Structure

API route structure, endpoint conventions, and URL mapping.

> Status: **template**. The table below is generated from the controllers; update it whenever a route changes.

---

## 1. URL Mapping

| Layer | Segment | Example |
|---|---|---|
| Base | `TODO:` e.g. `https://api.example.com` | — |
| Prefix | `TODO:` `/api/v1` — **not currently set** | — |
| Controller | `@Controller('<plural-resource>')` | `/meters` |
| Action | `/<resource>/:id/<verb>` | `/payments/:id/approve` |

> **Known inconsistency:** `main.ts` does **not** call `app.setGlobalPrefix(...)`, so routes are actually served at `/meters`, `/auth`, etc. Every Swagger annotation nevertheless documents `/api/v1/...`. Pick one and make them agree:
>
> - **Option A (recommended):** add `app.setGlobalPrefix('api/v1')` in `main.ts` — the Swagger paths become correct.
> - **Option B:** change all Swagger `pathExample` arguments to the unprefixed paths.
>
> `TODO:` decide before the API is published.

---

## 2. Route Table

Legend: **P** = public, **A** = authenticated, **R** = role required.

### 2.1 Auth — `/auth`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| POST | `/auth/register` | `AuthController.register` | `TODO:` | `RegisterDto` | `RegisterResponseDto` |
| POST | `/auth/login` | `AuthController.login` | P | `LoginDto` | `LoginResponseDto` |
| POST | `/auth/refresh` | — | P | `TODO:` | `TODO:` |

### 2.2 Meters — `/meters`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| GET | `/meters/export` | `exportMeters` | A | — | Excel file |
| POST | `/meters/import` | `importMeters` | A | multipart `file` | `MeterImportResponseDto` |
| POST | `/meters/create` | `createMeter` | A | `CreateMeterDto` | `CreateMeterDataDto` |
| GET | `/meters/all` | `getMeters` | R `OWNER` | `PaginationDto` | paginated `CreateMeterDataDto` |
| GET | `/meters/:id` | `getMeter` | A | — | `CreateMeterDataDto` |
| PUT | `/meters/:id` | `updateMeter` | A | `UpdateMeterDto` | `CreateMeterDataDto` |
| DELETE | `/meters/:id` | `deleteMeter` | A | — | — |
| POST | `/meters/login` | `memberLogin` | P | `MemberLoginDto` | `MemberLoginResponseDto` |

### 2.3 Readings — `/readings`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| POST | `/readings` | `createReading` | A | `CreateMeterReadingDto` | `MeterReadingDataDto` |
| GET | `/readings/all` | `getReadings` | A | `PaginationDto` | paginated `MeterReadingDataDto` |
| GET | `/readings/:id` | `getReading` | A | — | `MeterReadingDataDto` |
| DELETE | `/readings/:id` | `deleteReading` | A | — | empty object |

### 2.4 Bills — `/bills`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| POST | `/bills` | `createBill` | A | `CreateBillDto` | `CreateBillResponseDto` |
| GET | `/bills/all` | `getAllBills` | R `OWNER` | `PaginationDto` | paginated `BillListItemDto` |
| GET | `/bills/:id` | `getBill` | R | — | `BillDataDto` |

### 2.5 Payments — `/payments`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| GET | `/payments/total` | `totalPayments` | A | — | number |
| GET | `/payments/meter/:id/total` | `getMeterByIdTotalAmount` | A | — | number |
| POST | `/payments` | `createPayment` | A | `CreatePaymentDto` | `PaymentDataDto` |
| GET | `/payments` | `getPayments` | A | `PaginationDto` | paginated `PaymentDataDto` |
| GET | `/payments/:id` | `getPayment` | A | — | `PaymentDataDto` |
| PATCH | `/payments/:id/approve` | `approvePayment` | R | — | `PaymentDataDto` |

### 2.6 Payment Accounts — `/payment-account`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| POST | `/payment-account` | `createPaymentAccount` | A | `CreatePaymentAccountDto` | `PaymentAccountDataDto` |
| GET | `/payment-account` | `getPaymentAccounts` | A | — | list of `PaymentAccountDataDto` |
| GET | `/payment-account/:id` | `getPaymentAccount` | A | — | `PaymentAccountDataDto` |
| PATCH | `/payment-account/:id` | `updatePaymentAccount` | A | `UpdatePaymentAccountDto` | `PaymentAccountDataDto` |

### 2.7 Notifications — `/notifications`

| Method | Path | Handler | Access | Request | Response |
|---|---|---|---|---|---|
| GET | `/notifications/events` | `getNotifications` | P | — | SSE stream (`text/event-stream`) |
| POST | `/notifications/send` | `sendNotification` | A | `NotificationCreateDto` | `NotificationResponseDto` |

### 2.8 Meta

| Method | Path | Handler | Access | Notes |
|---|---|---|---|---|
| GET | `/` | `AppController` | A | Health / root. `@SkipThrottle()`, but still auth-protected by the global guard |
| GET | `/api-doc` | Swagger UI | P | OpenAPI UI |
| GET | `/reference` | Scalar | P | Scalar API reference |

---

## 3. Conventions

### 3.1 Resource naming

| Rule | Example |
|---|---|
| Plural collection segment | `/meters`, `/bills`, `/payments` |
| Singular path parameter | `/:id` |
| Kebab-case for multi-word segments | `/payment-account` |
| Sub-resource for a filtered view | `/payments/meter/:id/total` |
| Verb for state transitions | `/payments/:id/approve` |
| Never a verb in a collection segment | ✗ `/getMeters` |

### 3.2 List endpoints

Two shapes exist today: `/resource/all` (meters, readings, bills) and `/resource` (payments, payment-account). **Standardize on `/resource` for lists** and keep `/all` only as a deprecated alias — or keep `/all` everywhere for consistency. `TODO:` pick one.

### 3.3 Query parameters for lists

`page`, `limit`, `search`, `searchField`, `sortBy`, `sortOrder` — see `api-convention.md` §4.1.

### 3.4 Response and status codes

Every route returns the success envelope built by `TransformInterceptor`; errors are normalized by `HttpExceptionFilter`. See `api-convention.md` §2–3.

### 3.5 Swagger annotations

Every route needs a response decorator and a message decorator:

```ts
@Post("create")
@ResponseMessage("Meter created successfully")
@ApiSingleResponse("Meter created successfully", CreateMeterDataDto, "/api/v1/meters", HttpStatus.CREATED)
async createMeter(@Body() dto: CreateMeterDto, @CurrentUser("id") userId: number) { ... }
```

---

## 4. Route Design Checklist

For each new route, answer:

- [ ] Resource path is plural and kebab-case
- [ ] Method matches the semantics (GET read, POST create/action, PUT full replace, PATCH partial, DELETE remove)
- [ ] Public or protected? (Default: protected)
- [ ] Which role is required?
- [ ] Is the query scoped to the caller's own records?
- [ ] Request DTO with `class-validator` rules
- [ ] Response DTO that excludes sensitive fields
- [ ] `@ResponseMessage` set
- [ ] Swagger response decorator set
- [ ] Row added to the table in §2
- [ ] `docs/context/api-convention.md` updated if a new pattern was introduced

---

## 5. Versioning Strategy

`TODO:` choose one:

| Strategy | Shape | Trade-off |
|---|---|---|
| URL prefix | `/api/v1/meters` | Visible, cache-friendly, needs a proxy rule to strip the prefix |
| Header | `Accept-Version: 1` | Clean URLs, harder to test in a browser |
| No versioning | `/meters` | Fastest to start; breaking changes become painful |

Recommendation: URL prefix. Set it with `app.setGlobalPrefix('api/v1')` in `main.ts`, and add `enableVersioning` only if multiple major versions must run side by side.

---

## 6. Open Items

- [ ] Resolve the `/api/v1` prefix mismatch (see §1).
- [ ] Standardize list endpoints on `/resource` vs `/resource/all`.
- [ ] Fill in the access column for every route.
- [ ] Add the missing routes: refresh token, logout, password change, notification list/mark-read, meter readings history.
- [ ] Document WebSocket events (namespace, event names, payload shape).
