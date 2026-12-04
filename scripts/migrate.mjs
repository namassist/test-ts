/**
 * Applies SQL migrations from ./drizzle. Plain JS with only production deps,
 * so it runs in the slim "migrator" image / a release step on any platform.
 *
 *   DATABASE_URL=postgres://… node scripts/migrate.mjs
 */
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is required')
  process.exit(1)
}

const client = postgres(url, {
  max: 1,
  ssl: process.env.DATABASE_SSL === 'require' ? 'require' : false,
  onnotice: () => {},
})

try {
  const t0 = Date.now()
  await migrate(drizzle(client), { migrationsFolder: new URL('../drizzle', import.meta.url).pathname })
  console.log(`✓ migrations applied in ${Date.now() - t0}ms`)
} catch (err) {
  console.error('✗ migration failed:', err)
  process.exitCode = 1
} finally {
  await client.end()
}
