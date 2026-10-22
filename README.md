# Meter Payment

A water-meter billing system for a village water committee. Staff record
meters, the readings taken from them, and the bills that follow. Members look
up their meter, see what they owe, and record a payment against it.

- **Backend**: NestJS + Prisma + Postgres, with a Socket.IO stream for
  notifications and SeaweedFS (S3-compatible) for uploaded files.
- **Frontend**: React + Vite + TypeScript in [`client/`](client), with
  TanStack Router, TanStack Query, React Hook Form + Zod and Shadcn UI.

## Running it

You need Node 20+ and Docker.

```bash
# 1. database
docker compose up -d          # Postgres on :5439, db meter_payment_db

# 2. backend
npm install
cp .env.example .env          # then edit the secrets
npx prisma migrate deploy
npm run start                 # http://localhost:3000

# 3. frontend
cd client
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173
```

The API docs are at `http://localhost:3000/api-doc` (Swagger UI) and
`http://localhost:3000/reference` (Scalar).

## The data

| Table | What it holds |
|---|---|
| `User` | Staff accounts. A role of `OWNER` sees everything, `MEMBER` sees less. |
| `Meter` | A meter and the member who pays for it. |
| `MeterReading` | A reading taken from a meter on a date. Unique per meter and date. |
| `Bill` | What a meter owes for one reading. A reading can only be billed once. |
| `Payment` | A payment against a bill. The receipt number is unique. |
| `PaymentAccount` | Where members pay, one per channel, with a QR image. |
| `Notification` | A message to one meter. |

Amounts are stored as decimals, never as floating point. A bill's amount is
the usage (the difference between two readings) times the unit price.

## Notifications

Notifications are pushed over a Socket.IO websocket, not polled:

- a member connects with their meter number and phone, and joins the room
  for that meter;
- an owner connects with their access token and joins the room that receives
  every notification.

`GET /notifications` lists them, `DELETE /notifications/:id` removes one.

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

`agent.md` holds the rules the code follows. `docs/context/` explains the API
conventions, the auth model and the data model.
