import { createFileRoute } from '@tanstack/react-router'
import { pingDatabase } from '~/server/employees.server'

/**
 * GET /api/health — server route (no UI). For load balancers, Docker and
 * orchestrators: 200 when the database answers, 503 otherwise.
 */
export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const dbLatencyMs = await pingDatabase()
          return Response.json(
            { status: 'ok', db: { status: 'up', latencyMs: dbLatencyMs } },
            { headers: { 'Cache-Control': 'no-store' } },
          )
        } catch (err) {
          console.error('[health] database unreachable', err)
          return Response.json(
            { status: 'degraded', db: { status: 'down' } },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      },
    },
  },
})
