import { Suspense, useEffect } from 'react'
import { Await, Link, createFileRoute, notFound, useCanGoBack, useRouter } from '@tanstack/react-router'
import { getEmployee, getEmployeeReviews } from '~/functions/employees.functions'
import { STATUS_LABEL, employeeIdSchema } from '~/lib/employees.schema'
import { fmt } from '~/lib/format'
import { NotFound, Skeleton } from '~/components/Boundaries'
import { pushRecentEmployee } from '~/lib/preferences'

/**
 * /employees/:employeeId — SSR mode: full (`ssr: true`), with streaming.
 * Profile is critical (awaited); review history comes from a "slow service"
 * and streams in after the shell.
 */
export const Route = createFileRoute('/employees/$employeeId')({
  ssr: true,

  // Path params are normalized (emp-00042 → EMP-00042)...
  params: {
    parse: ({ employeeId }) => ({ employeeId: employeeId.toUpperCase() }),
    stringify: ({ employeeId }) => ({ employeeId }),
  },

  // ...and validated before any server call: a malformed id is a 404, not a 500.
  beforeLoad: ({ params }) => {
    if (!employeeIdSchema.safeParse(params.employeeId).success) throw notFound()
  },

  loader: async ({ params }) => {
    const reviews = getEmployeeReviews({ data: { id: params.employeeId } })
    const profile = await getEmployee({ data: { id: params.employeeId } }) // throws notFound()
    return { ...profile, reviews }
  },

  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.employee.firstName} ${loaderData.employee.lastName} — Staffbook` },
          { name: 'description', content: `${loaderData.employee.title}, ${loaderData.employee.department}` },
        ]
      : [{ title: 'Employee not found — Staffbook' }],
  }),

  notFoundComponent: () => <NotFound>No employee with that id exists.</NotFound>,
  component: EmployeePage,
})

function EmployeePage() {
  const { employee: e, manager, directReports, reviews } = Route.useLoaderData()
  const router = useRouter()
  const canGoBack = useCanGoBack()

  useEffect(() => {
    pushRecentEmployee({ id: e.id, name: `${e.firstName} ${e.lastName}`, title: e.title })
  }, [e.id, e.firstName, e.lastName, e.title])

  return (
    <div className="stack">
      <div>
        {canGoBack ? (
          <button className="btn btn-ghost" onClick={() => router.history.back()}>
            ← Back to results
          </button>
        ) : (
          <Link to="/employees" className="btn btn-ghost">
            ← Directory
          </Link>
        )}
      </div>

      <section className="panel profile">
        <span className="avatar avatar-lg" aria-hidden>
          {e.firstName[0]}
          {e.lastName[0]}
        </span>
        <div className="profile-main">
          <h1>
            {e.firstName} {e.lastName}
          </h1>
          <p className="muted">
            {e.title} · {e.level} · {e.department}
          </p>
          <span className={`badge badge-${e.status}`}>{STATUS_LABEL[e.status]}</span>
        </div>
        <dl className="facts">
          <Fact label="Employee ID" value={<span className="mono">{e.id}</span>} />
          <Fact label="Email" value={<a href={`mailto:${e.email}`}>{e.email}</a>} />
          <Fact label="Location" value={e.location} />
          <Fact label="Hired" value={fmt.date(e.hireDate)} />
          <Fact label="Salary" value={<span className="mono">{fmt.money(e.salary)}</span>} />
          <Fact label="Rating" value={`${e.rating.toFixed(1)} / 5`} />
          <Fact
            label="Manager"
            value={
              manager ? (
                <Link to="/employees/$employeeId" params={{ employeeId: manager.id }}>
                  {manager.firstName} {manager.lastName}
                </Link>
              ) : (
                '—'
              )
            }
          />
        </dl>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Performance reviews</h2>
          <Suspense fallback={<Skeleton rows={5} height={40} />}>
            <Await promise={reviews}>
              {(list) =>
                list.length === 0 ? (
                  <p className="muted">No reviews yet.</p>
                ) : (
                  <ol className="reviews">
                    {list.map((r) => (
                      <li key={r.year}>
                        <span className="mono">{r.year}</span>
                        <span className="rating-bar" style={{ '--w': `${(r.rating / 5) * 100}%` } as React.CSSProperties} />
                        <strong>{r.rating.toFixed(1)}</strong>
                        <p className="muted">{r.summary}</p>
                      </li>
                    ))}
                  </ol>
                )
              }
            </Await>
          </Suspense>
        </section>

        <section className="panel">
          <h2>Direct reports</h2>
          {directReports.length === 0 ? (
            <p className="muted">No direct reports.</p>
          ) : (
            <ul className="reports">
              {directReports.map((r) => (
                <li key={r.id}>
                  <Link to="/employees/$employeeId" params={{ employeeId: r.id }} className="person">
                    <span className="avatar" aria-hidden>
                      {r.firstName[0]}
                      {r.lastName[0]}
                    </span>
                    <span>
                      <strong>
                        {r.firstName} {r.lastName}
                      </strong>
                      <small className="muted">{r.title}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
