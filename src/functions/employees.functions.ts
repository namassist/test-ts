/**
 * Typed server functions — the ONLY bridge from routes to server-only code.
 *
 * Safe to import from anywhere: on the client the Start compiler replaces each
 * `.handler()` body with an RPC stub, and the `~/server/*.server` import is
 * tree-shaken away. On the server (including during SSR) they run directly.
 *
 * Every input is validated server-side with Zod because these are public
 * HTTP endpoints, regardless of what the router already validated.
 */
import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import { employeeFiltersInput, employeeIdInput, listEmployeesInput } from '~/lib/employees.schema'
import { findEmployee, queryEmployees, reviewHistory, summarizeEmployees } from '~/server/employees.server'

export const listEmployees = createServerFn({ method: 'GET' })
  .validator(listEmployeesInput)
  .handler(({ data }) => queryEmployees(data))

/** Aggregates over the filtered set; streamed by /employees (not awaited in the loader). */
export const getEmployeeStats = createServerFn({ method: 'GET' })
  .validator(employeeFiltersInput)
  .handler(({ data }) => summarizeEmployees(data))

/** Company-wide summary for /analytics. */
export const getWorkforceSummary = createServerFn({ method: 'GET' }).handler(() => summarizeEmployees({}))

export const getEmployee = createServerFn({ method: 'GET' })
  .validator(employeeIdInput)
  .handler(async ({ data }) => {
    const found = await findEmployee(data.id)
    if (!found) throw notFound()
    return found
  })

/** Review history; streamed by the profile page. */
export const getEmployeeReviews = createServerFn({ method: 'GET' })
  .validator(employeeIdInput)
  .handler(({ data }) => reviewHistory(data.id))
