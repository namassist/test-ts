/**
 * Global middleware, registered in src/start.ts.
 * Only the `.server()` callbacks run, and only on the server.
 */
import { createMiddleware } from '@tanstack/react-start'
import { isNotFound, isRedirect } from '@tanstack/react-router'

/**
 * Server-function errors are serialized to the browser. Never leak internals
 * (SQL, connection strings, stack traces) in production: log the real error,
 * send a generic one. Router control flow (notFound/redirect) passes through.
 */
export const maskServerFnErrors = createMiddleware({ type: 'function' }).server(async ({ next, serverFnMeta }) => {
  const t0 = performance.now()
  try {
    const result = await next()
    if (import.meta.env.DEV) console.info(`[serverFn] ${serverFnMeta.name} ${(performance.now() - t0).toFixed(1)}ms`)
    return result
  } catch (err) {
    if (isNotFound(err) || isRedirect(err)) throw err
    // Zod validation failures are the caller's fault and safe to describe.
    if (err instanceof Error && err.name === 'ZodError') throw err
    console.error(`[serverFn] ${serverFnMeta.name} failed`, err)
    if (import.meta.env.DEV) throw err
    throw new Error('Something went wrong. Please try again.')
  }
})

/** Baseline security headers on every document and RPC response. */
export const securityHeaders = createMiddleware().server(async ({ next }) => {
  const result = await next()
  const h = result.response.headers
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set('X-Frame-Options', 'DENY')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (!import.meta.env.DEV) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  return result
})
