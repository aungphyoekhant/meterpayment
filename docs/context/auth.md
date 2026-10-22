# Authentication & Authorization

Authentication flow, token handling, roles, and security protocols.

> Status: **template**. `TODO:` items require team decisions.
> Related: [`api-convention.md`](./api-convention.md) · [`data-model.md`](./data-model.md)

---

## 1. Overview

Two identities exist in the system:

| Identity | Identified by | Stored in | Login endpoint |
|---|---|---|---|
| **Owner** (user) | `email` + `password` | `User` table | `POST /auth/login` |
| **Member** (meter holder) | `meterNumber` + `phone` | `Meter` table | `POST /meters/login` |

Both receive a JWT pair. Authorization uses the Prisma `Role` enum.

---

## 2. Authentication Flow

### 2.1 Owner login

```
POST /auth/login
{ "email": "owner@example.com", "password": "••••••••" }

1. Find User by email           → not found  → BadRequestException("Invalid email or password")
2. bcrypt.compare(password)     → mismatch   → BadRequestException("Invalid email or password")
3. Sign access token  (JWT_ACCESS_SECRET, 1d)
4. Sign refresh token (JWT_REFRESH_SECRET, 7d)
5. Persist refresh token on User.refreshToken
6. Return { access_token, refresh_token, user: { id, email, role } }
```

### 2.2 Member login

```
POST /meters/login
{ "meterNumber": "MT-0001", "phone": "09..." }

1. Find Meter by meterNumber (+ phone) → not found → unauthorized error
2. Check meter.status === ACTIVE      → inactive → unauthorized error
3. Issue token pair with the meter identity
4. Return { access_token, refresh_token, ... }
```

> `TODO:` confirm whether member login issues a `User`-scoped token or a meter-scoped one, and how the two identity spaces are kept apart in the JWT payload.

### 2.3 Register

```
POST /auth/register
{ "name": "...", "email": "...", "password": "...", "phone": "..." }

1. Check email uniqueness       → exists → BadRequestException("User already exists")
2. bcrypt.hash(password, 10)
3. Create User with role OWNER (default) and status ACTIVE
```

> **Security note:** registration is currently a **public** route and self-assigns the `OWNER` role. If registration should be invite-only or admin-approved, gate it — see [Open Items](#11-open-items).

---

## 3. Token Handling

| Token | Lifetime | Secret | Storage (server) | Purpose |
|---|---|---|---|---|
| Access token | `1d` | `JWT_ACCESS_SECRET` | none | Authenticate every request |
| Refresh token | `7d` (`JWT_REFRESH_EXPIRATION`) | `JWT_REFRESH_SECRET` | `User.refreshToken` | Obtain a new access token |

### 3.1 Access token payload

```json
{
  "sub": 12,
  "email": "owner@example.com",
  "role": "OWNER",
  "iat": 1757300000,
  "exp": 1757386400
}
```

### 3.2 Transport

```
Authorization: Bearer <access_token>
```

Extracted by `ExtractJwt.fromAuthHeaderAsBearerToken()` in `JwtStrategy`.

### 3.3 Refresh flow

> `TODO:` **Not implemented.** There is no refresh endpoint, yet `AuthService.login` issues a refresh token and stores it on the user. Define:
>
> - `POST /auth/refresh` — accepts the refresh token, verifies it against `JWT_REFRESH_SECRET`, rotates it, returns a new access token.
> - Revocation: clearing `User.refreshToken` on logout, or a deny-list.
> - Whether the refresh token is rotated on every use, and how reuse is detected.

### 3.4 Logout

> `TODO:` Not implemented. Decide between client-side token discard and server-side revocation (clear `User.refreshToken`).

---

## 4. Authorization

### 4.1 Roles

Defined in `prisma/schema/user.prisma`:

```prisma
enum Role {
  OWNER
  MEMBER
}
```

| Role | Who | Typical permissions |
|---|---|---|
| `OWNER` | Registered user / building owner | Manage meters, readings, bills, approve payments, manage payment accounts |
| `MEMBER` | Meter holder | View own bills, make payments, receive notifications |

### 4.2 Enforcement

| Mechanism | Scope | Usage |
|---|---|---|
| `JwtAuthGuard` | **Global** (`APP_GUARD`) | All routes require a valid token unless marked `@Public()` |
| `RolesGuard` | **Per route** (`@UseGuards(RolesGuard)`) | Requires `@Roles(Role.OWNER)` metadata |
| `@Public()` | Per route | Opts a route out of the global auth guard |
| `@CurrentUser()` | Per controller | Reads `id` / `email` / `role` from the request user |

```ts
@Roles(Role.OWNER)
@UseGuards(RolesGuard)
@Get("all")
async getMeters(@Query() dto: PaginationDto) { ... }
```

> **Trap:** `RolesGuard` is **not** registered globally. `@Roles(...)` alone does nothing — `@UseGuards(RolesGuard)` is required. `TODO:` consider registering it globally so a missing `@UseGuards` fails closed rather than open.

### 4.3 Ownership checks

Role checks alone are not enough. Every query must also be scoped to the caller's own records.

```ts
// Correct — scope by the authenticated user
await this.prisma.meter.findMany({ where: { userId: user.id } });

// Wrong — any owner sees every owner's meters
await this.prisma.meter.findMany();
```

`TODO:` audit each service for tenant/owner scoping. Ownership is currently enforced inconsistently.

### 4.4 Route access matrix

| Route | Method | Public | Required role |
|---|---|---|---|
| `/auth/register` | POST | `TODO:` | — |
| `/auth/login` | POST | Yes | — |
| `/meters/login` | POST | Yes | — |
| `/meters/all` | GET | Yes | `OWNER` |
| `/meters` | POST/GET/PUT/DELETE | No | `TODO:` |
| `/meters/import`, `/meters/export` | POST/GET | No | `TODO:` |
| `/readings` | CRUD | No | `TODO:` |
| `/bills` | CRUD | No | `TODO:` |
| `/payments` | CRUD | No | `TODO:` |
| `/payments/:id/approve` | PATCH | No | `TODO:` |
| `/payment-account` | CRUD | No | `TODO:` |
| `/notifications/send` | POST | No | `TODO:` |

Fill in every row before shipping.

---

## 5. Passwords

| Rule | Value |
|---|---|
| Hashing | bcrypt |
| Cost factor | `10` |
| Storage | `User.password` (hash only) |
| Never returned | `password` and `refreshToken` are excluded from every response DTO |
| Never logged | No credential values in logs or error messages |

> `TODO:` add a password policy (min length, complexity) enforced in the DTO, and a password reset / change flow.

---

## 6. Request Identity Plumbing

```
JwtStrategy.validate(payload)
  → { id: payload.sub, email: payload.email, role: payload.role }
  → request.user
  → @CurrentUser("id") userId
```

`@CurrentUser()` (`src/modules/auth/decorators/get-user.decorator.ts`) reads from the request. Use it — never re-derive the user id from the request body.

---

## 7. Security Protocols

### 7.1 Already in place

| Control | Implementation |
|---|---|
| Security headers | `helmet` with a tuned CSP in `main.ts` |
| CORS | `app.enableCors({ origin: true, credentials: true })` — **tighten to an allow-list** |
| Rate limiting | `ThrottlerGuard`, Redis-backed, 10 requests / 10 s |
| Input validation | Global `ValidationPipe` with `whitelist: true` (strips unknown fields) |
| Password hashing | bcrypt, cost 10 |
| Request id | `RequestIdMiddleware` for tracing |
| File upload limits | `ParseFilePipe` + `MaxFileSizeValidator` (5 MB) |

### 7.2 Gaps to close

| Gap | Severity | Action |
|---|---|---|
| CORS `origin: true` reflects any origin | High | Replace with an explicit allow-list of client origins |
| Registration is public and self-assigns `OWNER` | High | Gate registration or default to a restricted role |
| No refresh endpoint / no revocation | Medium | Implement refresh + logout revocation |
| No account lockout on failed logins | Medium | Add throttling on the login route specifically |
| Socket.IO has no handshake auth | Medium | Verify the token during the handshake |
| `sortBy` / `searchField` are client-controlled | Medium | Whitelist allowed columns per endpoint |
| No password policy | Low | Add DTO-level validation |
| Secrets via `process.env` without validation | Low | Validate required env vars at boot (fail fast) |

---

## 8. Error Responses

| Situation | Status | Body |
|---|---|---|
| Missing token | `401` | `{ "success": false, "statusCode": 401, "message": "Unauthorized", ... }` |
| Invalid/expired token | `401` | Same envelope |
| Wrong role | `403` | `{ "success": false, "statusCode": 403, "message": "Forbidden", ... }` |
| Invalid credentials | `400` | `{ "success": false, "statusCode": 400, "message": "Invalid email or password", ... }` |
| Duplicate email | `400` | `{ "success": false, "statusCode": 400, "message": "User already exists", ... }` |

> Note: invalid credentials return `400`, not `401`. `TODO:` decide whether to align this with the `401` convention (it leaks less about which half was wrong either way, but `401` is more standard).

---

## 9. Session & Token Storage (Client-Side)

> `TODO:` document for the frontend team.

| Client | Storage | Notes |
|---|---|---|
| Web (SPA) | `TODO:` memory + refresh cookie, or `localStorage` | `localStorage` is XSS-exposed; prefer an httpOnly refresh cookie |
| Mobile | Secure storage (Keychain / Keystore) | — |

---

## 10. Testing Auth

| Test | Target |
|---|---|
| Public route reachable without a token | `@Public()` route returns `200` |
| Protected route without a token | `401` |
| Invalid signature | `401` |
| Expired token | `401` |
| Wrong role | `403` |
| Owner cannot read another owner's data | scoped query returns `404`/`403` |
| Password hash never appears in a response | assert `password` absent |

---

## 11. Open Items

- [ ] Implement `POST /auth/refresh` and logout revocation.
- [ ] Restrict CORS to an explicit origin allow-list.
- [ ] Decide whether registration is public, invite-only, or admin-created.
- [ ] Register `RolesGuard` globally so role checks fail closed.
- [ ] Audit every service for owner-scoped queries.
- [ ] Add login-specific rate limiting / account lockout.
- [ ] Add Socket.IO handshake authentication.
- [ ] Add a password policy and password-change flow.
- [ ] Validate required environment variables at application startup.
- [ ] Fill in the route access matrix above.
