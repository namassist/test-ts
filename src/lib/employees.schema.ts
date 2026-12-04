/**
 * Shared, isomorphic contract for the employee domain.
 *
 * This module is imported by routes (client + server) AND by server functions,
 * so it must stay free of server-only code. It defines:
 *   - the enum vocabularies used by filters and the dataset
 *   - the URL search-param schema (validated by the router)
 *   - the server-function input schemas (validated again on the server)
 */
import { z } from 'zod'

export const DEPARTMENTS = [
  'Engineering',
  'Product',
  'Design',
  'Marketing',
  'Sales',
  'Finance',
  'People',
  'Legal',
  'Support',
  'Operations',
] as const

export const STATUSES = ['active', 'on_leave', 'probation', 'terminated'] as const

export const LOCATIONS = [
  'Jakarta',
  'Singapore',
  'Tokyo',
  'Sydney',
  'Berlin',
  'London',
  'New York',
  'San Francisco',
  'Remote',
] as const

export const LEVELS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7'] as const

export const SORT_FIELDS = [
  'lastName',
  'department',
  'title',
  'location',
  'salary',
  'hireDate',
  'rating',
] as const

export const PAGE_SIZES = [10, 25, 50, 100] as const

export type Department = (typeof DEPARTMENTS)[number]
export type EmployeeStatus = (typeof STATUSES)[number]
export type Location = (typeof LOCATIONS)[number]
export type Level = (typeof LEVELS)[number]
export type SortField = (typeof SORT_FIELDS)[number]

export interface Employee {
  id: string
  firstName: string
  lastName: string
  email: string
  department: Department
  title: string
  level: Level
  location: Location
  status: EmployeeStatus
  salary: number
  hireDate: string // ISO date (YYYY-MM-DD) — serializable across the wire
  rating: number // 1.0 – 5.0
  managerId: string | null
}

export const STATUS_LABEL: Record<EmployeeStatus, string> = {
  active: 'Active',
  on_leave: 'On leave',
  probation: 'Probation',
  terminated: 'Terminated',
}

/* -------------------------------------------------------------------------- */
/*  URL search params                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Every field uses `.catch()` so a malformed or hand-edited URL never throws:
 * the bad value is dropped/reset and the page still renders.
 *
 * The router JSON-parses search values, so `?page=2` arrives as the number 2
 * and `?q=123` arrives as the number 123 (hence the string|number union).
 */
const optionalText = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim().slice(0, 100))
  .optional()
  .catch(undefined)

const optionalMoney = z.number().int().min(0).max(10_000_000).optional().catch(undefined)

export const SEARCH_DEFAULTS = {
  sort: 'lastName',
  order: 'asc',
  page: 1,
  pageSize: 25,
} as const satisfies {
  sort: SortField
  order: 'asc' | 'desc'
  page: number
  pageSize: (typeof PAGE_SIZES)[number]
}

export const employeeSearchSchema = z.object({
  q: optionalText,
  department: z.enum(DEPARTMENTS).optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
  location: z.enum(LOCATIONS).optional().catch(undefined),
  level: z.enum(LEVELS).optional().catch(undefined),
  minSalary: optionalMoney,
  maxSalary: optionalMoney,
  sort: z.enum(SORT_FIELDS).default(SEARCH_DEFAULTS.sort).catch(SEARCH_DEFAULTS.sort),
  order: z.enum(['asc', 'desc']).default(SEARCH_DEFAULTS.order).catch(SEARCH_DEFAULTS.order),
  page: z.number().int().min(1).max(10_000).default(SEARCH_DEFAULTS.page).catch(SEARCH_DEFAULTS.page),
  pageSize: z
    .literal(PAGE_SIZES)
    .default(SEARCH_DEFAULTS.pageSize)
    .catch(SEARCH_DEFAULTS.pageSize),
})

export type EmployeeSearch = z.output<typeof employeeSearchSchema>

/* -------------------------------------------------------------------------- */
/*  Server-function inputs                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Server functions are public HTTP endpoints, so they re-validate input
 * strictly (no `.catch()` fallbacks — bad input is a 400, not a silent fix).
 */
export const listEmployeesInput = z.object({
  q: z.string().max(100).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  status: z.enum(STATUSES).optional(),
  location: z.enum(LOCATIONS).optional(),
  level: z.enum(LEVELS).optional(),
  minSalary: z.number().int().min(0).optional(),
  maxSalary: z.number().int().min(0).optional(),
  sort: z.enum(SORT_FIELDS),
  order: z.enum(['asc', 'desc']),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
})

export type ListEmployeesInput = z.infer<typeof listEmployeesInput>

export const employeeFiltersInput = listEmployeesInput.pick({
  q: true,
  department: true,
  status: true,
  location: true,
  level: true,
  minSalary: true,
  maxSalary: true,
})

export type EmployeeFilters = z.infer<typeof employeeFiltersInput>

export const employeeIdSchema = z.string().regex(/^EMP-\d{5}$/, 'Invalid employee id')

export const employeeIdInput = z.object({ id: employeeIdSchema })

export function pickFilters(search: EmployeeFilters): EmployeeFilters {
  const { q, department, status, location, level, minSalary, maxSalary } = search
  return { q: q || undefined, department, status, location, level, minSalary, maxSalary }
}
