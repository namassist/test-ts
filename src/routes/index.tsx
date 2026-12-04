import { Link, createFileRoute, linkOptions } from '@tanstack/react-router'

/** / — SSR mode: full. Static content, no loader. */
export const Route = createFileRoute('/')({
  ssr: true,
  component: Home,
})

const ROUTES = [
  {
    link: linkOptions({ to: '/employees' }),
    mode: 'ssr: true',
    title: 'Employee directory',
    body: '5,000 employees with URL-driven filters, sorting and pagination. The table is in the initial HTML; aggregate stats stream in afterwards.',
  },
  {
    link: linkOptions({ to: '/employees/$employeeId', params: { employeeId: 'EMP-00013' } }),
    mode: 'ssr: true',
    title: 'Employee profile',
    body: 'Validated path params, a 404 boundary, and a slow review history that streams in after the profile is shown.',
  },
  {
    link: linkOptions({ to: '/analytics' }),
    mode: "ssr: 'data-only'",
    title: 'Analytics',
    body: 'The loader runs on the server and its data ships with the document; the charts render only in the browser, sized to the viewport.',
  },
  {
    link: linkOptions({ to: '/preferences' }),
    mode: 'ssr: false',
    title: 'Preferences',
    body: 'Browser-only state (localStorage). The server sends the shell; loader and component run on the client.',
  },
]

function Home() {
  return (
    <div className="stack">
      <section className="hero">
        <h1>Staffbook</h1>
        <p className="muted">
          A TanStack Start reference app: file-based routes, validated search params, route loaders, typed server
          functions, full-document SSR and streaming. Each route uses the SSR mode that fits its data.
        </p>
        <Link to="/employees" className="btn btn-primary">
          Open the directory →
        </Link>
      </section>
      <div className="cards">
        {ROUTES.map((r) => (
          <Link key={r.title} {...r.link} className="card panel">
            <code className="tag">{r.mode}</code>
            <h2>{r.title}</h2>
            <p className="muted">{r.body}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
