# Meter Payment

Meter Payment is a production-oriented water-meter billing and attendance
platform. Owners manage the organization, employees use NFC/QR attendance,
and members view meters, bills, payments, and course enrollment.

- **Backend**: NestJS + Prisma + Postgres, with a Socket.IO stream for
  notifications and SeaweedFS (S3-compatible) for uploaded files.
- **Frontend**: React + Vite + TypeScript in [`client/`](client), with
  TanStack Router, TanStack Query, React Hook Form + Zod, and Shadcn UI.
- **Supporting services**: PostgreSQL for persistence and Redis for cache and
  throttling. The API listens on port `3000`; the Vite frontend listens on
  port `5173` by default.

## Running it

You need Node 24+ and Docker.

```bash
# 1. infrastructure
docker compose up -d          # Postgres on :5439; Redis on :6380

# 2. backend
npm install
cp .env.example .env          # then edit the secrets
npx prisma migrate deploy
npm run dev                   # http://localhost:3000

# 3. frontend
cd client
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173
```

Set `OWNER_REGISTRATION_KEY` to a strong secret before creating an owner account.
Enter that key in the registration form. An empty key disables owner registration.

If port `3000` is already in use, find and stop the exact listener before
starting another API process:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
kill <pid>
```

### Demo data

Populate the local database with repeatable demo users, meters, readings, bills,
payments, notifications, NFC cards/devices, scan logs, and an open attendance
session:

```bash
npm run seed:demo
```

The command prints the demo login credentials and QR/NFC identifiers after it
finishes. It is safe to run repeatedly; records are upserted by their stable
demo identifiers.

For the attendance-only fixture:

```bash
npm run seed:attendance-example
```

To record employee attendance, assign an active **Employee** NFC card and
register an active **Attendance** reader. For a physical tap, the reader
integration must authenticate the card and send a signed
`POST /attendance/scan` request. Device credentials stay on the reader.

For a supervised QR check-in, open **Attendance**, select the employee card
and the active reader, and choose **Record attendance**. The first scan opens
the session. Scan again after the 60-second duplicate-tap window to check out.
The example seed creates a completed session directly and is intended for
local demos.

The API docs are at `http://localhost:3000/api-doc` (Swagger UI) and
`http://localhost:3000/reference` (Scalar).

## Features

- Owner registration, authentication, and role-based authorization.
- Meter readings, bills, payment records, payment accounts, and notifications.
- 2D NFC cards with UUID-backed card IDs, reader devices, taps, and scan logs.
- QR attendance registration and employee self-service attendance.
- Owner-only course CRUD, employee enrollment, payment-reference approval, and
  course assignment from a user detail page.
- Responsive create, edit, list, and detail pages; destructive actions require
  confirmation.

## The data model

| Table | What it holds |
|---|---|
| `User` | Staff accounts. A role of `OWNER` sees everything, `MEMBER` sees less. |
| `Meter` | A meter and the member who pays for it. |
| `MeterReading` | A reading taken from a meter on a date. Unique per meter and date. |
| `Bill` | What a meter owes for one reading. A reading can only be billed once. |
| `Payment` | A payment against a bill. The receipt number is unique. |
| `PaymentAccount` | Where members pay, one per channel, with a QR image. |
| `Notification` | A message to one meter. |
| `NfcCard` / `ReaderDevice` | Card identity, device authorization, and tap history. |
| `AttendanceSession` / `AttendanceRecord` | Attendance sessions and employee scans. |
| `Course` / `CourseEnrollment` | Courses, enrollment state, and payment approval. |

Amounts are stored as decimals, never as floating point. A bill's amount is
the usage (the difference between two readings) times the unit price.

## Notifications

Notifications are pushed over a Socket.IO websocket, not polled:

- a member connects with the access token from meter sign-in and joins
  the room for that meter;
- an owner connects with their access token and joins the room that receives
  every notification.

`GET /notifications` lists the notifications available to the caller. An
owner can remove one with `DELETE /notifications/:id`.

## Layout

```
src/                 backend
  common/            prisma, filters, interceptors, decorators, utils
  modules/           one folder per feature (auth, meters, bills, ...)
  modules/notification/  the websocket gateway and the notification store
client/src/
  components/        shared UI (ui/ holds the Shadcn components)
  features/          one folder per feature, with its forms and tables
  hooks/             shared hooks
  router/            the TanStack Router setup and the route files
  services/          the api client and one service per feature
  types/             the types that mirror the API
docs/context/        the conventions, written down
```

[`AGENTS.md`](AGENTS.md) holds the agent workflow references. [`docs/workflow.md`](docs/workflow.md)
defines the design, ticket, implementation, and verification process.
[`GLOSSARY.md`](GLOSSARY.md) is the canonical domain vocabulary, while
`docs/context/` explains API conventions, authentication, and the data model.

## Verification

Run the relevant checks before opening a pull request:

```bash
npm run generate
npm run build
cd client && npm run build
npx prisma migrate status
```

For database changes, verify PostgreSQL is reachable and apply migrations with
`npm run migrate`. Verify the complete user flow, including authorization,
loading/empty/error states, and mobile layouts—not only compilation.

## CloudOps monitoring

The backend uses `@aungphyokhant/cloudops-nest-sdk` to send process CPU, memory, uptime, completed HTTP request counts, response times and HTTP error events to CloudOps every five seconds. Configure `CLOUDOPS_URL` and `CLOUDOPS_API_KEY` in the backend's local `.env`; the key must be the project's ingestion key, never the CloudOps admin key. Both values are required when starting the backend.

Run CloudOps at `http://127.0.0.1:4000`, then restart this backend with `npm run dev`. In CloudOps Swagger (`http://127.0.0.1:4000/docs`), authorize using the CloudOps admin key and read the meterpayment project's summary and metrics. The locally saved `CLOUDOPS_PROJECT_ID` identifies that project. A sample arrives after approximately five seconds.

HTTP status codes 400 and above count as failed requests; automatic error events contain generic status codes without request bodies, credentials, exception messages or stacks. WebSockets, background jobs and process crashes are not automatically captured. Telemetry delivery times out after three seconds, drops failed windows, and does not block application requests. If CloudOps is unavailable, the backend continues serving requests.

SDK configuration is in `src/app.module.ts`; shutdown cleanup is enabled in `src/main.ts`. Node.js 24 or newer is required by the SDK. For separate containers or machines, set `CLOUDOPS_URL` to the reachable core-server address.
