/**
 * SERVER-ONLY employee queries (PostgreSQL via Drizzle).
 *
 * Two independent guards keep this out of the browser bundle:
 *   1. the `*.server.*` filename (denied for the client by import protection)
 *   2. the explicit marker import below
 *
 * All filtering, sorting, aggregation and pagination happen in SQL.
 */
import '@tanstack/react-start/server-only'
import { and, asc, count, desc, eq, getTableColumns, gte, like, lte, sql, type SQL } from 'drizzle-orm'
import { getDb, schema } from './db/client.server'
import {
  DEPARTMENTS,
  type Employee,
  type EmployeeFilters,
  type ListEmployeesInput,
  type SortField,
} from '~/lib/employees.schema'

const { employees, performanceReviews } = schema

/** Public row shape: everything except internal/search columns. */
const { search: _search, createdAt: _c, updatedAt: _u, ...employeeColumns } = getTableColumns(employees)

/** Escape LIKE wildcards so user input is matched literally. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)

function whereClause(f: EmployeeFilters): SQL | undefined {
  const q = f.q?.trim().toLowerCase()
  return and(
    q ? like(employees.search, `%${escapeLike(q)}%`) : undefined,
    f.department ? eq(employees.department, f.department) : undefined,
    f.status ? eq(employees.status, f.status) : undefined,
    f.location ? eq(employees.location, f.location) : undefined,
    f.level ? eq(employees.level, f.level) : undefined,
    f.minSalary !== undefined ? gte(employees.salary, f.minSalary) : undefined,
    f.maxSalary !== undefined ? lte(employees.salary, f.maxSalary) : undefined,
  )
}

const SORT_COLUMNS = {
  lastName: [employees.lastName, employees.firstName],
  department: [employees.department],
  title: [employees.title],
  location: [employees.location],
  salary: [employees.salary],
  hireDate: [employees.hireDate],
  rating: [employees.rating],
} satisfies Record<SortField, unknown[]>

export async function queryEmployees(input: ListEmployeesInput) {
  const db = getDb()
  const where = whereClause(input)
  const dir = input.order === 'asc' ? asc : desc
  // `id` is a unique tiebreaker so rows never shift between pages.
  const orderBy = [...SORT_COLUMNS[input.sort].map((c) => dir(c)), asc(employees.id)]

  const page = async (n: number) =>
    db
      .select(employeeColumns)
      .from(employees)
      .where(where)
      .orderBy(...orderBy)
      .limit(input.pageSize)
      .offset((n - 1) * input.pageSize)

  const [[totals], [dataset], firstTry] = await Promise.all([
    db.select({ total: count() }).from(employees).where(where),
    db.select({ size: count() }).from(employees),
    page(input.page),
  ])

  const total = totals?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / input.pageSize))
  const clamped = Math.min(input.page, pageCount)
  // The router redirects to `clamped` anyway; fetch the right rows for it.
  const rows: Employee[] = clamped === input.page ? firstTry : await page(clamped)

  return { rows, total, page: clamped, pageSize: input.pageSize, pageCount, datasetSize: dataset?.size ?? 0 }
}

export async function summarizeEmployees(filters: EmployeeFilters) {
  const db = getDb()
  const grouped = await db
    .select({
      department: employees.department,
      headcount: count(),
      payroll: sql<number>`coalesce(sum(${employees.salary}), 0)::float8`,
      avgSalary: sql<number>`coalesce(round(avg(${employees.salary})), 0)::int`,
      avgRating: sql<number>`coalesce(round(avg(${employees.rating}), 1), 0)::float8`,
      active: sql<number>`count(*) filter (where ${employees.status} = 'active')::int`,
    })
    .from(employees)
    .where(whereClause(filters))
    .groupBy(employees.department)

  const byDept = new Map(grouped.map((g) => [g.department, g]))
  const headcount = grouped.reduce((n, g) => n + g.headcount, 0)
  const payroll = grouped.reduce((n, g) => n + g.payroll, 0)
  const active = grouped.reduce((n, g) => n + g.active, 0)

  return {
    headcount,
    payroll,
    avgSalary: headcount ? Math.round(payroll / headcount) : 0,
    activeShare: headcount ? active / headcount : 0,
    departments: DEPARTMENTS.map((department) => {
      const g = byDept.get(department)
      return {
        department,
        headcount: g?.headcount ?? 0,
        avgSalary: g?.avgSalary ?? 0,
        avgRating: g?.avgRating ?? 0,
      }
    }),
  }
}

export async function findEmployee(id: string) {
  const db = getDb()
  const [employee] = await db.select(employeeColumns).from(employees).where(eq(employees.id, id)).limit(1)
  if (!employee) return null

  const [manager, directReports] = await Promise.all([
    employee.managerId
      ? db
          .select(employeeColumns)
          .from(employees)
          .where(eq(employees.id, employee.managerId))
          .limit(1)
          .then(([m]) => m ?? null)
      : null,
    db
      .select(employeeColumns)
      .from(employees)
      .where(eq(employees.managerId, id))
      .orderBy(asc(employees.lastName), asc(employees.id))
      .limit(12),
  ])

  return { employee, manager, directReports }
}

export async function reviewHistory(id: string) {
  return getDb()
    .select({
      year: performanceReviews.year,
      rating: performanceReviews.rating,
      summary: performanceReviews.summary,
    })
    .from(performanceReviews)
    .where(eq(performanceReviews.employeeId, id))
    .orderBy(desc(performanceReviews.year))
}

/** Liveness + DB reachability, for load balancers / orchestrators. */
export async function pingDatabase() {
  const t0 = performance.now()
  await getDb().execute(sql`select 1`)
  return Math.round(performance.now() - t0)
}
