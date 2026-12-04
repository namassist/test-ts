import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

/**
 * Deployment target is a build-time concern only.
 *
 * The application (routes, loaders, server functions) never references a
 * specific runtime. Nitro adapts the server bundle to the chosen preset:
 *
 *   NITRO_PRESET=node-server        npm run build   (default)
 *   NITRO_PRESET=bun                npm run build
 *   NITRO_PRESET=vercel             npm run build
 *   NITRO_PRESET=netlify            npm run build
 *   NITRO_PRESET=cloudflare_module  npm run build
 *
 * Because server code only uses Web-standard APIs (no `node:*` imports),
 * the same source runs on Node, Bun, Deno and edge/worker runtimes.
 */
export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackStart({
      // Server-only code must never reach the browser bundle. Defaults deny
      // `*.server.*` and `@tanstack/react-start/server`; we also deny the whole
      // src/server/ tree, and fail the build instead of mocking.
      importProtection: {
        behavior: 'error',
        client: {
          files: ['**/*.server.*', '**/src/server/**'],
          specifiers: ['@tanstack/react-start/server', 'postgres', /^drizzle-orm/],
        },
      },
    }),
    nitro(),
    viteReact(),
  ],
})
