# Food Delivery Backend

NestJS + Mongoose (MongoDB Atlas) backend implementing `docs/api-contract.md`.

## Stack

- NestJS 10, Mongoose, class-validator DTO validation
- JWT auth (`@nestjs/jwt` + `bcryptjs`)
- Security/docs: helmet, CORS from `CLIENT_ORIGIN`, Swagger at `/api/docs`
- Runtime: compiled `dist/` output

## Project structure

```
src/
├── config/        environment validation (class-validator)
├── common/        global module, guards, decorators, exception filter,
│                  pagination helpers, connection-level toJSON plugin
├── health/        GET /api/v1/health
├── users/         user schema and service
├── auth/          register / login / me endpoints
├── restaurants/   public list/detail, owner create/update
├── categories/    owner menu categories
├── products/      owner menu products
├── addresses/     customer addresses
├── orders/        customer and owner order endpoints
└── main.ts        bootstrap, prefix, pipes, filters, CORS, Swagger
```

Layers follow the NestJS module pattern: controllers → services → Mongoose
schemas. Responses use the contract error shape `{ error: { code, message,
details? } }`.

## Setup

### 1. MongoDB Atlas

1. Create a free cluster at <https://www.mongodb.com/cloud/atlas> (M0).
2. Create a database user under **Database Access** and set a password.
3. Under **Network Access**, add your IP (or `0.0.0.0/0` for development only).
4. Click **Connect → Drivers**, copy the connection string. It looks like:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority`

### 2. Environment variables

```bash
cp .env.example .env
```

Edit `.env` (never commit it):

| Variable | Description |
| --- | --- |
| `PORT` | API port (digits only, e.g. `4000`) |
| `MONGODB_URI` | Atlas connection string from step 1 |
| `JWT_SECRET` | Long random string for signing tokens |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`) |
| `CLIENT_ORIGIN` | Frontend origin allowed by CORS (e.g. `http://localhost:5173`) |
| `NODE_ENV` | `development`, `test`, or `production` |

The server validates these at startup and exits with the names of any
missing/invalid variables (values are never printed).

### 3. Install & run

```bash
npm install
npm run start:dev   # watch mode — http://localhost:4000/api/v1
```

Production:

```bash
npm run build
npm start
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run start:dev` | Dev server with reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server |
| `npm run lint` | ESLint the `src/` TypeScript files |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Jest (`--passWithNoTests` until specs are added) |

## Verification

Health check:

```bash
curl http://localhost:4000/api/v1/health
# {"status":"ok","db":"up"}
```

Swagger docs (non-production only):

```text
http://localhost:4000/api/docs
```

Unknown routes return the contract 404 shape:

```bash
curl http://localhost:4000/api/v1/nope
# {"error":{"code":"NOT_FOUND","message":"Route not found"}}
```
