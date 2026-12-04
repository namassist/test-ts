/// <reference types="vite/client" />
import { useEffect, type ReactNode } from 'react'
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import appCss from '~/styles.css?url'
import { applyPreferences, readPreferences } from '~/lib/preferences'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Staffbook — Employee Directory' },
      { name: 'description', content: 'TanStack Start example: SSR, streaming, typed server functions.' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    ],
  }),
  // The shell is always server-rendered (even for ssr:false routes), so the
  // document, <head>, and nav arrive as real HTML on every request.
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  // Client-only side effect; the client-only fns are never invoked on the server.
  useEffect(() => applyPreferences(readPreferences()), [])

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden>▦</span> Staffbook
        </Link>
        <nav className="nav">
          <Link to="/employees" activeProps={{ className: 'active' }}>
            Directory
          </Link>
          <Link to="/analytics" activeProps={{ className: 'active' }}>
            Analytics
          </Link>
          <Link to="/preferences" activeProps={{ className: 'active' }}>
            Preferences
          </Link>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
