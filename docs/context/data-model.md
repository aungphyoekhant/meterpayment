# Data Model

Database schema structure, entity relationships, enums, and data validation rules.

> Source of truth: [`prisma/schema/`](../../prisma/schema) — one file per domain (`user.prisma`, `meter.prisma`, `reading.prisma`, `bill.prisma`, `payment.prisma`, `notification.prisma`). Generated client: `generated/prisma` (never edit by hand).
> Status: **template**. `TODO:` items require domain decisions.

---

## 1. Overview

| Item | Value |
|---|---|
| Database | PostgreSQL |
| ORM | Prisma 7, client output → `generated/prisma` |
| Schema files | `prisma/schema/` (one file per domain) |
| Migration command | `npm run migrate` |
| Regenerate client | `npm run generate` |
| Money type | `Decimal(12,2)` |
| Reading type | `Decimal(12,3)` |
| Primary keys | `Int @id @default(autoincrement())` |
| Timestamps | `createdAt` / `updatedAt` on every mutable model |

### Entity relationship summary

```
User 1 ────< Meter
User 1 ────< (own auth, refresh token)

Meter 1 ────< MeterReading
Meter 1 ────< Bill
Meter 1 ────< Notification

MeterReading 1 ────1 Bill        (Bill.readingId is unique)

Bill 1 ────< Payment
PaymentAccount 1 ────1 (per PaymentMethod)
```

---

## 2. Models

### 2.1 `User`

The owner account.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `name` | `String` | required | |
| `email` | `String` | required, **unique** | Login identifier |
| `password` | `String` | required | bcrypt hash, cost 10 |
| `phone` | `String?` | optional | |
| `refreshToken` | `String?` | optional | Current refresh token |
| `role` | `Role` | default `OWNER` | |
| `status` | `UserStatus` | default `ACTIVE` | |
| `createdAt` | `DateTime` | default `now()` | |
| `updatedAt` | `DateTime` | updated | |

**Relations:** `meters Meter[]` (onDelete: `Restrict`)

> **TODO:** `password` is required, so a passwordless/social-login user cannot exist. Make it nullable if that is planned. `refreshToken` should probably be indexed if lookups are added.

---

### 2.2 `Meter`

A meter belonging to an owner, used by a member.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `meterNumber` | `String` | required, **unique** | Member login identifier |
| `memberName` | `String` | required | Name of the person using the meter |
| `phone` | `String?` | optional | Member login identifier |
| `address` | `String?` | optional | |
| `status` | `MeterStatus` | default `ACTIVE` | |
| `role` | `Role` | default `MEMBER` | Role of the meter holder |
| `userId` | `Int` | FK → `User.id` | Owner of the meter |
| `createdAt` | `DateTime` | default `now()` | |
| `updatedAt` | `DateTime` | updated | |

**Relations:** `user User` (Restrict), `readings MeterReading[]`, `notifications Notification[]`, `bills Bill[]`

> **TODO:** `memberName` and `phone` are duplicated from the member's identity — define whether they are the source of truth or a copy.

---

### 2.3 `MeterReading`

A single reading taken from a meter.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `meterId` | `Int` | FK → `Meter.id` | onDelete: `Cascade` |
| `reading` | `Decimal(12,3)` | required | Consumption value |
| `readingDate` | `DateTime` | required | Date the reading was taken |
| `createdAt` | `DateTime` | default `now()` | |
| | | **unique(`meterId`, `readingDate`)** | One reading per meter per day |

**Relations:** `meter Meter` (Cascade), `bill Bill?`

> **TODO:** confirm the reading unit (kWh), whether the value is a cumulative counter or a consumption delta, and whether the daily uniqueness is the right rule (some meters are read monthly).

---

### 2.4 `Bill`

A bill generated from a reading.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `meterId` | `Int` | FK → `Meter.id` | onDelete: `Restrict` |
| `readingId` | `Int` | FK → `MeterReading.id`, **unique** | onDelete: `Restrict` |
| `previousReading` | `Decimal(12,3)` | required | |
| `currentReading` | `Decimal(12,3)` | required | |
| `usage` | `Decimal(12,3)` | required | `current - previous` |
| `unitPrice` | `Decimal(12,2)` | required | Price per unit at billing time |
| `amount` | `Decimal(12,2)` | required | `usage * unitPrice` |
| `status` | `BillStatus` | default `UNPAID` | |
| `dueDate` | `DateTime` | required | |
| `createdAt` | `DateTime` | default `now()` | |
| `updatedAt` | `DateTime` | updated | |

**Relations:** `meter Meter` (Restrict), `reading MeterReading` (Restrict), `payments Payment[]`

> **TODO:** define the rounding rule for `amount` (e.g. `round(usage * unitPrice, 2)`), and whether a tariff/tier model applies.

---

### 2.5 `Payment`

A payment against a bill.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `billId` | `Int` | FK → `Bill.id` | onDelete: `Restrict`, indexed |
| `amount` | `Decimal(12,2)` | required | |
| `paymentMethod` | `PaymentMethod` | required | |
| `receiptNumber` | `String` | required, **unique** | |
| `transactionImage` | `String?` | optional | S3 object key |
| `status` | `PaymentStatus` | default `PENDING` | |
| `paidAt` | `DateTime?` | optional, indexed | Set on approval |
| `createdAt` | `DateTime` | default `now()` | |
| `updatedAt` | `DateTime` | updated | |

**Relations:** `bill Bill` (Restrict)

> **TODO:** decide whether a payment can cover multiple bills, and how the bill status is recalculated from a set of payments (partial payments are implied by `BillStatus.PARTIAL`).

---

### 2.6 `PaymentAccount`

The merchant account that receives a payment for a given method.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `paymentMethod` | `PaymentMethod` | required, **unique** | One account per method |
| `accountName` | `String` | required | |
| `accountNumber` | `String` | required | |
| `qrImageKey` | `String` | required | S3 key of the QR image |
| `isActive` | `Boolean` | default `true` | |
| `createdAt` | `DateTime` | default `now()` | |
| `updatedAt` | `DateTime` | updated | |

> **TODO:** `accountNumber` is a sensitive value (bank/KPay account). Consider encryption at rest and restricting read access to `OWNER`.

---

### 2.7 `Notification`

A notification delivered to a member.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Int` | PK, autoincrement | |
| `meterId` | `Int` | FK → `Meter.id` | onDelete: `Cascade`, indexed |
| `title` | `String` | required | |
| `message` | `String` | required | |
| `isRead` | `Boolean` | default `false` | |
| `createdAt` | `DateTime` | default `now()` | |

---

## 3. Enums

| Enum | Values | Default | Notes |
|---|---|---|---|
| `Role` | `OWNER`, `MEMBER` | `OWNER` on `User`, `MEMBER` on `Meter` | Imported from `generated/prisma/enums` |
| `UserStatus` | `ACTIVE`, `INACTIVE` | `ACTIVE` | Enforced anywhere? `TODO:` |
| `MeterStatus` | `ACTIVE`, `INACTIVE` | `ACTIVE` | Checked on member login |
| `BillStatus` | `UNPAID`, `PARTIAL`, `PAID`, `OVERDUE`, `CANCELLED` | `UNPAID` | Transition rules below |
| `PaymentMethod` | `CASH`, `KPAY`, `WAVE`, `CBPAY` | — | Local Myanmar payment methods |
| `PaymentStatus` | `PENDING`, `APPROVED`, `REJECTED` | `PENDING` | |

### 3.1 `BillStatus` transitions

```
        ┌──────────┐   payment (partial)   ┌──────────┐
        │  UNPAID  │ ───────────────────▶ │ PARTIAL  │
        └────┬─────┘                      └────┬─────┘
             │  payment (full)                 │  payment (full)
             ▼                                 ▼
        ┌──────────┐                      ┌──────────┐
        │   PAID   │ ◀───────────────────│  PAID    │
        └──────────┘                      └──────────┘

        any ──cancel──▶ CANCELLED
        dueDate < now and not PAID ──▶ OVERDUE
```

> **TODO:** the transition rules are inferred from the enum values, not implemented in a single place. Extract them into a `BillStatusMachine`/state helper so the rule lives in one file.

### 3.2 `PaymentStatus` transitions

```
PENDING ──approve──▶ APPROVED
PENDING ──reject───▶ REJECTED
```

> `TODO:` are `APPROVED`/`REJECTED` terminal? Can a rejected payment be resubmitted?

---

## 4. Constraints & Indexes

| Table | Constraint | Type | Purpose |
|---|---|---|---|
| `User` | `email` | unique | Login identity |
| `Meter` | `meterNumber` | unique | Member login identity |
| `MeterReading` | `(meterId, readingDate)` | unique | One reading per meter per day |
| `Bill` | `readingId` | unique | One bill per reading |
| `Payment` | `receiptNumber` | unique | Receipt identity |
| `PaymentAccount` | `paymentMethod` | unique | One account per method |
| `Payment` | `billId` | index | Bill → payments lookups |
| `Payment` | `paidAt` | index | Date-range payment queries |
| `Notification` | `meterId` | index | Meter → notifications lookups |

> **TODO:** add indexes on `Meter.userId` (owner scoping) and `Bill.meterId` / `Bill.status` (billing dashboards). Neither is indexed today.

---

## 5. Data Validation Rules

### 5.1 Where validation lives

| Layer | Mechanism | Covers |
|---|---|---|
| HTTP input | `class-validator` on DTOs | Required, type, format, range |
| Domain | Service-level checks | Business rules (e.g. duplicate email, meter ownership) |
| Database | Prisma schema (types, `unique`, `notNull`) | Structural integrity |
| Enum membership | Prisma enums | Closed value sets |

### 5.2 Field rules

| Field | Rule | Enforced by | Status |
|---|---|---|---|
| `User.email` | Valid email, unique, lowercase-normalized | DTO `@IsEmail()` + DB unique | Lowercasing not implemented — `TODO:` |
| `User.password` | Min length `TODO:` (e.g. 8) | DTO | `TODO:` |
| `User.phone` | Optional, phone format | DTO | `TODO:` |
| `Meter.meterNumber` | Required, unique, non-empty | DTO + DB unique | Format `TODO:` (e.g. `MT-0001`) |
| `Meter.phone` | Optional, phone format | DTO | `TODO:` |
| `MeterReading.reading` | `>= 0`, max 3 decimals | DTO + `Decimal(12,3)` | `TODO:` DTO range check |
| `MeterReading.readingDate` | Not in the future | DTO | `TODO:` |
| `Bill.amount` | `>= 0`, 2 decimals | `Decimal(12,2)` | Rounding rule `TODO:` |
| `Bill.dueDate` | Required, future at creation | DTO | `TODO:` |
| `Payment.amount` | `> 0`, 2 decimals | DTO | `TODO:` |
| `Payment.receiptNumber` | Required, unique | DTO + DB unique | Format `TODO:` |
| `Payment.transactionImage` | Optional S3 key, validated file type/size | `ParseFilePipe` | `TODO:` mime allow-list |
| `PaymentAccount.accountNumber` | Required | DTO | Format per method `TODO:` |

### 5.3 Numeric precision

| Concept | Column type | Notes |
|---|---|---|
| Money (amount, unit price) | `Decimal(12,2)` | Max 9,999,999,999.99. Never a JS `number`. |
| Readings / usage | `Decimal(12,3)` | 3 decimal places |
| Percentages / rates | `TODO:` | Not currently modeled — add `Decimal(5,4)` if needed |

**Rules**

1. Never use JS `number` for money or readings.
2. Use `Prisma.Decimal` for arithmetic and round explicitly at the boundary.
3. Serializing `Decimal` to JSON — `TODO:` confirm the strategy (Prisma returns a `Decimal` object; the DTO layer must convert it to a string or number consistently). A string is safest.

---

## 6. Data Lifecycle

| Entity | Created by | Modified | Deleted |
|---|---|---|---|
| `User` | `POST /auth/register` | `TODO:` | Soft delete via `status = INACTIVE` |
| `Meter` | `POST /meters/create`, Excel import | `PUT /meters/:id` | `DELETE /meters/:id` |
| `MeterReading` | `POST /readings` | Immutable | `DELETE /readings/:id` (cascades the bill) |
| `Bill` | `POST /bills`, cron | On payment | `TODO:` cancel path |
| `Payment` | `POST /payments` | Approve/reject | `TODO:` |
| `PaymentAccount` | `POST /payment-account` | `PATCH` | `TODO:` |
| `Notification` | `POST /notifications/send`, cron | Mark read | `TODO:` |

### Delete behavior summary

| Deleting | Effect |
|---|---|
| `User` | **Blocked** (`Restrict`) while meters exist |
| `Meter` | **Blocked** (`Restrict`) while bills exist; readings and notifications cascade |
| `MeterReading` | Cascades its `Bill` → `Restrict` on `Bill` prevents it, so deletion is effectively blocked while a bill exists |
| `Bill` | **Blocked** (`Restrict`) while payments exist |
| `Payment` | No dependents |

> **TODO:** the reading → bill cascade is contradictory (`MeterReading.meter` cascades, but `Bill.reading` restricts). Verify the intended behavior and make it explicit.

---

## 7. Migrations

```bash
npm run migrate      # create + apply a dev migration
npm run generate     # regenerate the Prisma client
npm run reset        # DESTRUCTIVE — drops and recreates the database
npm run db           # Prisma Studio
```

Rules:

1. Always edit the matching file in `prisma/schema/` first, then migrate — never hand-edit migration SQL unless necessary.
2. Name migrations after the change: `20261022_add_bill_status_index`.
3. Run `npm run generate` after every schema change and before `npm run build`.
4. Never edit `generated/prisma/**` — it is regenerated output.
5. Production migrations must be applied by the deployment pipeline, not by hand.

---

## 8. Seeding & Fixtures

> `TODO:` No seed script exists. Add `prisma/seed.ts` with a few realistic fixtures (one owner, two meters, readings, a bill, a payment) and register it in `package.json` (`prisma.seed`).

| Fixture | Purpose |
|---|---|
| `TODO:` | — |

---

## 9. Open Items

- [ ] Add indexes on `Meter.userId`, `Bill.meterId`, `Bill.status`.
- [ ] Decide whether `User.password` should be nullable (passwordless login).
- [ ] Normalize `User.email` to lowercase on write.
- [ ] Extract `BillStatus` transition rules into one place.
- [ ] Define the `Decimal` → JSON serialization strategy.
- [ ] Resolve the reading → bill delete-behavior contradiction.
- [ ] Define meter number, receipt number, and phone formats; add DTO validation for them.
- [ ] Add a seed script.
- [ ] Document the calculation formula for `usage` and `amount` (tiered pricing?).
