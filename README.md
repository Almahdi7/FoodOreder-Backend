# Food Delivery Backend

Node.js + TypeScript + Express + Mongoose backend for the food delivery app.
API contract: [docs/api-contract.md](docs/api-contract.md) (single source of truth).

## Stack

- Express 5, Mongoose (MongoDB Atlas), Zod validation, JWT auth (jsonwebtoken + bcryptjs)
- Security/observability: helmet, cors, morgan
- Runtime: `tsx` for dev, compiled `dist/` for production

## Project structure

```
src/
├── config/        env validation (Zod) + MongoDB connection
├── middleware/    errorHandler, notFound, validate (Zod helper)
├── models/        Mongoose schemas (empty for now)
├── controllers/   route handlers (empty for now)
├── services/      business logic (empty for now)
├── routes/        index.ts mounts everything under /api/v1
├── types/         contract types + Express Request augmentation
└── utils/         AppError, asyncHandler, pagination, toJSON transform
```

Layers: routes → controllers → services → models. Async handlers are wrapped
with `asyncHandler`; all errors funnel into `errorHandler`, which returns the
contract error shape `{ error: { code, message, details? } }`.

## Setup

### 1. MongoDB Atlas

1. Create a free cluster at <https://www.mongodb.com/cloud/atlas> (M0).
2. Create a database user (Database Access) and set a password.
3. Under Network Access, add your IP (or `0.0.0.0/0` for development only).
4. Click **Connect → Drivers**, copy the connection string. It looks like:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority`

### 2. Environment variables

```bash
cp .env.example .env
```

Edit `.env` (never commit it):

| Variable | Description |
| --- | --- |
| `PORT` | Server port (default `4000`) |
| `MONGODB_URI` | Atlas connection string from step 1 |
| `JWT_SECRET` | Long random string for signing tokens |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`) |
| `CLIENT_ORIGIN` | Frontend origin allowed by CORS (e.g. `http://localhost:5173`) |

The server validates these at startup and exits with the names of any
missing/invalid variables (values are never printed).

### 3. Install & run

```bash
npm install
npm run dev        # tsx watch — http://localhost:4000
```

Production:

```bash
npm run build
npm start
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server with reload (tsx watch) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server |
| `npm run typecheck` | `tsc --noEmit` |

## Testing

Health check:

```bash
curl http://localhost:4000/api/v1/health
# {"status":"ok","db":"connected"}
```

Unknown routes return the contract 404 shape:

```bash
curl http://localhost:4000/api/v1/nope
# {"error":{"code":"NOT_FOUND","message":"Route not found"}}
```
