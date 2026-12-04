/**
 * Validated server environment. Read lazily (on first use) so the module is
 * safe to import at build time, and fails fast with a clear message at runtime.
 */
import '@tanstack/react-start/server-only'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DATABASE_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).default(5000),
  /** Require TLS to the database (managed providers). `disable` for local/docker networks. */
  DATABASE_SSL: z.enum(['disable', 'require']).default('disable'),
})

export type ServerEnv = z.infer<typeof envSchema>

let cached: ServerEnv | undefined

export function serverEnv(): ServerEnv {
  if (cached) return cached
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    throw new Error(`Invalid server environment:\n${z.prettifyError(parsed.error)}`)
  }
  return (cached = parsed.data)
}
