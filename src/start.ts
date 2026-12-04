import { createStart } from '@tanstack/react-start'
import { maskServerFnErrors, securityHeaders } from './middleware'

/**
 * Global Start instance.
 * - `defaultSsr: true` = full-document SSR + streaming unless a route opts out
 *   with `ssr: 'data-only'` or `ssr: false`.
 * - Middleware applies to every request / every server function.
 */
export const startInstance = createStart(() => ({
  defaultSsr: true,
  requestMiddleware: [securityHeaders],
  functionMiddleware: [maskServerFnErrors],
}))
