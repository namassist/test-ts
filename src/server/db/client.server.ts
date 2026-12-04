/**
 * Postgres connection pool (postgres.js) + Drizzle instance.
 *
 * postgres.js runs on Node, Bun and Deno, and on Cloudflare Workers with
 * `nodejs_compat` (ideally behind Hyperdrive), so the app code is unchanged
 * across deployment targets; only DATABASE_URL differs.
 */
import '@tanstack/react-start/server-only'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { serverEnv } from '../env.server'
import * as schema from './schema'

function createDb() {
  const env = serverEnv()
  const client = postgres(env.DATABASE_URL, {
    max: env.DATABASE_POOL_MAX,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: env.DATABASE_SSL === 'require' ? 'require' : false,
    connection: {
      statement_timeout: env.DATABASE_STATEMENT_TIMEOUT_MS,
      application_name: 'staffbook',
    },
  })
  return { client, db: drizzle(client, { schema }) }
}

type DbHandle = ReturnType<typeof createDb>

// Reuse one pool per process (also survives Vite HMR in dev).
const g = globalThis as typeof globalThis & { __staffbookDb?: DbHandle }

function handle(): DbHandle {
  return (g.__staffbookDb ??= createDb())
}

export const getDb = () => handle().db
export const getSqlClient = () => handle().client
export { schema }
