# Staffbook — TanStack Start reference app

An employee directory (5,000 employees in **PostgreSQL**) built with **TanStack Start**:
file-based routes, validated search params, route loaders, typed server
functions, full-document SSR with streaming, and a per-route SSR mode.

## Local development

```bash
npm install
cp .env.example .env     # DATABASE_URL → 127.0.0.1:5433
npm run db:setup         # start Postgres (docker) → migrate → seed 5,000 employees
npm run dev              # http://localhost:3000
```

| Script | |
|---|---|
| `db:up` | Start only the `db` container (Postgres 17, `127.0.0.1:5433`) |
| `db:generate` | Generate a SQL migration after editing `src/server/db/schema.ts` |
| `db:migrate` | Apply migrations in `drizzle/` |
| `db:seed` | Wipe + load deterministic demo data (refuses in `NODE_ENV=production`; `--if-empty` never wipes) |
| `db:studio` | Drizzle Studio |
| `typecheck` | `tsc --noEmit` |

## Production

### Docker Compose (single host)

```bash
docker compose up -d --build                  # db → migrate (one-shot) → app
docker compose --profile seed run --rm seed   # optional demo data
curl localhost:3000/api/health                # {"status":"ok","db":{"status":"up",…}}
```

Set `POSTGRES_PASSWORD` (and friends) in the environment or a `.env` next to the compose
file. The defaults are for local use only.

### Dokploy (VPS)

Step-by-step guide: **[docs/DEPLOY-DOKPLOY.md](docs/DEPLOY-DOKPLOY.md)**. It uses
`docker-compose.dokploy.yml`: no host ports, Traefik routing via `dokploy-network`, a required
`POSTGRES_PASSWORD`, and an optional one-time demo seed (`SEED_DEMO_DATA=true`).

### Any other platform

1. Provision Postgres (RDS, Cloud SQL, Neon, Supabase, …) and set `DATABASE_URL`
   (`DATABASE_SSL=require` for managed providers).
2. Release step: `node scripts/migrate.mjs` (or the `migrator` image target).
3. Build for the platform (`npm run build:<target>`, see below) and run/deploy `.output`.

| Env var | Default | |
|---|---|---|
| `DATABASE_URL` | **required** | `postgres://user:pass@host:5432/db` |
| `DATABASE_POOL_MAX` | `10` | Connections per server instance |
| `DATABASE_STATEMENT_TIMEOUT_MS` | `5000` | Kills runaway queries |
| `DATABASE_SSL` | `disable` | `require` for managed Postgres |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Node server |

Env is validated with Zod on first use (`src/server/env.server.ts`), so a bad configuration
fails with a readable error.

### Production behaviour

- **Docker image**: multi-stage; the `runtime` image contains only Nitro's self-contained
  `.output`, runs as the non-root `node` user, and has a `HEALTHCHECK`.
- **Migrations** run as a separate one-shot step (`migrator` target), never at app boot, so
  scaling to N replicas never races on schema changes.
- **`GET /api/health`** → `200` with DB latency, or `503` if Postgres is unreachable.
- **Error masking**: a global server-function middleware (`src/middleware.ts`) logs the real
  error and sends a generic message, so SQL and connection details never reach the browser.
  `notFound`/`redirect` pass through.
- **Security headers** on every response (nosniff, frame-deny, referrer policy, HSTS in prod).
- **Pool** is one per process, with connect/idle/statement timeouts, and reconnects after DB restarts.

## Routes and SSR modes

| Route | `ssr` | Why |
|---|---|---|
| `/` | `true` | Static marketing content; plain HTML. |
| `/employees` | `true` | Shareable, crawlable list. Table is in the HTML; aggregate stats are an **un-awaited loader promise** that streams in later (`<Await>`). |
| `/employees/$employeeId` | `true` | Profile is awaited; review history streams in. Malformed / unknown ids → 404. |
| `/analytics` | `'data-only'` | Loader runs on the server (near the data), component renders on the client (charts measure the viewport). |
| `/preferences` | `false` | Reads `localStorage`; nothing useful can run on the server. The shell + nav are still SSR'd. |

The default is set once in `src/start.ts` (`defaultSsr: true`); routes opt out explicitly.

Streaming applies to browsers. For crawlers (detected via user-agent) Start waits
for all promises, so bots get a fully resolved document.

## URL search params (`/employees`)

`q, department, status, location, level, minSalary, maxSalary, sort, order, page, pageSize`

- Schema: `src/lib/employees.schema.ts` (`employeeSearchSchema`, Zod 4 passed straight to `validateSearch`).
- Every field `.catch()`es, so a hand-edited URL never errors: bad values are dropped and the
  request redirects to the canonical URL.
- `stripSearchParams(SEARCH_DEFAULTS)` keeps default values out of the URL.
- `loaderDeps: ({ search }) => search` → the loader re-runs and caches per filter combination
  (`defaultStaleTime: 30s`, so Back/Forward is instant).
- An out-of-range `page` (e.g. `?department=Legal&page=999`) redirects to the last page.
- Filters reset to page 1. Text and salary inputs are debounced and use `replace` so they don't
  add a history entry per keystroke.

Example: `/employees?department=Engineering&status=active&sort=salary&order=desc&page=2&pageSize=50`

## Database

- `src/server/db/schema.ts`: Drizzle schema (source of truth) → SQL migrations in `drizzle/`.
- `employees`: text PK (`EMP-00042`), check constraints on status/level/salary/rating,
  self-referencing `manager_id`, B-tree indexes on every filter/sort column.
- Free-text search uses a **generated `search` column + `pg_trgm` GIN index**, so
  `?q=wija` is an index scan, not a sequential scan. LIKE wildcards in user input are escaped.
- `performance_reviews`: `(employee_id, year)` PK, cascades on delete.
- All filtering, sorting, pagination (`LIMIT/OFFSET` with an `id` tiebreaker) and aggregation
  (`GROUP BY` + `FILTER`) run in SQL.

## Server/client boundaries

```
src/server/**                         SERVER ONLY: env, db pool, schema, queries
  ├─ import protection rule           → `src/server/**`, `*.server.*`, `postgres`, `drizzle-orm`
  │                                     denied in the client bundle (build error)
  └─ import '@tanstack/react-start/server-only'  → explicit marker on runtime modules
src/functions/employees.functions.ts  createServerFn: the only bridge; Zod-validated input
src/routes/api/health.ts              server route (HTTP handler, no UI)
src/middleware.ts                     global request + server-function middleware
src/lib/employees.schema.ts           isomorphic: shared types + schemas
src/lib/preferences.ts                createClientOnlyFn: browser storage, throws if called on server
```

Server functions are public HTTP endpoints, so they validate again with strict schemas (no
`.catch()` fallbacks), whatever the router already validated.

## Deployment targets

The application model doesn't change per target; only the Nitro preset does:

```bash
npm run build:node        # NITRO_PRESET=node-server
npm run build:bun
npm run build:vercel
npm run build:netlify
npm run build:cloudflare  # cloudflare_module
```

The DB driver (`postgres`) runs on Node, Bun and Deno, and on Cloudflare Workers with the
`nodejs_compat` flag. On Workers, point `DATABASE_URL` at a **Hyperdrive** binding's connection
string rather than opening raw connections per request. Docker builds take the target as a build
arg: `docker build --build-arg NITRO_PRESET=bun --target runtime .`
