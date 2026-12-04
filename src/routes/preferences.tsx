import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  clearRecentEmployees,
  readPreferences,
  readRecentEmployees,
  writePreferences,
  type Density,
} from '~/lib/preferences'
import { Skeleton } from '~/components/Boundaries'

/**
 * /preferences — SSR mode: OFF (`ssr: false`).
 *
 * Everything here lives in the browser (localStorage), so neither the loader
 * nor the component can run on the server. The server still streams the
 * document shell + nav; this route's pendingComponent fills the outlet until
 * the client loader runs.
 */
export const Route = createFileRoute('/preferences')({
  ssr: false,
  loader: () => ({ prefs: readPreferences(), recent: readRecentEmployees() }),
  head: () => ({ meta: [{ title: 'Preferences — Staffbook' }] }),
  pendingComponent: () => (
    <div className="panel">
      <Skeleton rows={4} height={28} />
    </div>
  ),
  // Browser storage changes outside the router; always re-read on entry.
  staleTime: 0,
  component: PreferencesPage,
})

function PreferencesPage() {
  const { prefs, recent } = Route.useLoaderData()
  const router = useRouter()

  const setDensity = (density: Density) => {
    writePreferences({ ...prefs, density })
    void router.invalidate()
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Preferences</h1>
          <p className="muted">
            Client-only route (<code>ssr: false</code>): data comes from <code>localStorage</code>, which does not
            exist on the server.
          </p>
        </div>
      </div>

      <section className="panel">
        <h2>Table density</h2>
        <div className="segmented" role="radiogroup" aria-label="Table density">
          {(['comfortable', 'compact'] as const).map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={prefs.density === d}
              className={prefs.density === d ? 'active' : undefined}
              onClick={() => setDensity(d)}
            >
              {d === 'comfortable' ? 'Comfortable' : 'Compact'}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="row-between">
          <h2>Recently viewed</h2>
          {recent.length > 0 && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                clearRecentEmployees()
                void router.invalidate()
              }}
            >
              Clear
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="muted">
            Nothing yet. Open an employee from the <Link to="/employees">directory</Link>.
          </p>
        ) : (
          <ul className="reports">
            {recent.map((r) => (
              <li key={r.id}>
                <Link to="/employees/$employeeId" params={{ employeeId: r.id }} className="person">
                  <span className="avatar" aria-hidden>
                    {r.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')}
                  </span>
                  <span>
                    <strong>{r.name}</strong>
                    <small className="muted">{r.title}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
