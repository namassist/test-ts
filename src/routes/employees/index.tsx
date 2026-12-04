import { Suspense } from 'react'
import { Await, createFileRoute, redirect, stripSearchParams, useRouterState } from '@tanstack/react-router'
import { getEmployeeStats, listEmployees } from '~/functions/employees.functions'
import { SEARCH_DEFAULTS, employeeSearchSchema, pickFilters } from '~/lib/employees.schema'
import { fmt } from '~/lib/format'
import { EmployeeFilters } from '~/components/employees/EmployeeFilters'
import { EmployeeTable } from '~/components/employees/EmployeeTable'
import { Pagination } from '~/components/employees/Pagination'
import { StatsCards, StatsSkeleton } from '~/components/employees/StatsCards'

/**
 * /employees — SSR mode: full (`ssr: true`).
 *
 * A shareable, crawlable list: the first page of results is in the HTML, the
 * slower aggregate stats stream in afterwards in the same response.
 */
export const Route = createFileRoute('/employees/')({
  ssr: true,

  // 1. Validate + coerce the URL. The router feeds the Zod schema directly
  //    (Standard Schema), so `Route.useSearch()` is fully typed.
  validateSearch: employeeSearchSchema,

  // 2. Keep URLs short: default values are removed from the query string.
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },

  // 3. The loader re-runs (and caches) per unique set of search params.
  loaderDeps: ({ search }) => search,

  loader: async ({ deps }) => {
    // NOT awaited → the promise is serialized into the SSR stream and resolved
    // on the client when the server finishes it. The page is not blocked on it.
    const stats = getEmployeeStats({ data: pickFilters(deps) })

    // Awaited → critical data, part of the initial HTML.
    const result = await listEmployees({ data: deps })

    // Out-of-range page (e.g. ?page=999 after filtering) → canonical URL.
    if (result.page !== deps.page) {
      throw redirect({ to: '/employees', search: { ...deps, page: result.page }, replace: true })
    }

    return { result, stats }
  },

  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `Employees · page ${loaderData.result.page} of ${loaderData.result.pageCount} — Staffbook`
          : 'Employees — Staffbook',
      },
    ],
  }),

  component: EmployeesPage,
})

function EmployeesPage() {
  const { result, stats } = Route.useLoaderData()
  const { sort, order } = Route.useSearch()
  const busy = useRouterState({ select: (s) => s.isLoading })

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Employee directory</h1>
          <p className="muted">
            {fmt.number(result.datasetSize)} employees · server-side filtering, sorting and pagination via typed
            server functions. Every view is a shareable URL.
          </p>
        </div>
      </div>

      <Suspense fallback={<StatsSkeleton />}>
        <Await promise={stats}>{(s) => <StatsCards stats={s} />}</Await>
      </Suspense>

      <EmployeeFilters />

      <EmployeeTable rows={result.rows} sort={sort} order={order} busy={busy} />

      <Pagination page={result.page} pageCount={result.pageCount} pageSize={result.pageSize} total={result.total} />
    </div>
  )
}
