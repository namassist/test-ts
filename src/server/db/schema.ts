/**
 * Database schema (Drizzle). Source of truth for migrations in /drizzle.
 *
 * Server-only: everything under src/server/ is denied to the client bundle by
 * the import-protection rule in vite.config.ts. (No marker import here, because
 * drizzle-kit loads this file outside Vite.) Relative imports for the same reason.
 */
import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import {
  LEVELS,
  STATUSES,
  type Department,
  type EmployeeStatus,
  type Level,
  type Location,
} from '../../lib/employees.schema'

const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '))

export const employees = pgTable(
  'employees',
  {
    id: text('id').primaryKey(), // public id, e.g. EMP-00042
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    email: text('email').notNull().unique(),
    department: text('department').$type<Department>().notNull(),
    title: text('title').notNull(),
    level: text('level').$type<Level>().notNull(),
    location: text('location').$type<Location>().notNull(),
    status: text('status').$type<EmployeeStatus>().notNull(),
    salary: integer('salary').notNull(),
    hireDate: date('hire_date', { mode: 'string' }).notNull(),
    rating: numeric('rating', { precision: 2, scale: 1, mode: 'number' }).notNull(),
    managerId: text('manager_id').references((): AnyPgColumn => employees.id, { onDelete: 'set null' }),
    /** Lower-cased haystack for free-text search, indexed with pg_trgm. */
    search: text('search')
      .notNull()
      .generatedAlwaysAs(
        sql`lower(id || ' ' || first_name || ' ' || last_name || ' ' || email || ' ' || title)`,
      ),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('employees_department_idx').on(t.department),
    index('employees_status_idx').on(t.status),
    index('employees_location_idx').on(t.location),
    index('employees_level_idx').on(t.level),
    index('employees_salary_idx').on(t.salary),
    index('employees_hire_date_idx').on(t.hireDate),
    index('employees_name_idx').on(t.lastName, t.firstName, t.id),
    index('employees_manager_idx').on(t.managerId),
    index('employees_search_trgm_idx').using('gin', sql`${t.search} gin_trgm_ops`),
    check('employees_status_chk', sql`${t.status} in (${inList(STATUSES)})`),
    check('employees_level_chk', sql`${t.level} in (${inList(LEVELS)})`),
    check('employees_salary_chk', sql`${t.salary} >= 0`),
    check('employees_rating_chk', sql`${t.rating} between 1 and 5`),
  ],
)

export const performanceReviews = pgTable(
  'performance_reviews',
  {
    employeeId: text('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    year: smallint('year').notNull(),
    rating: numeric('rating', { precision: 2, scale: 1, mode: 'number' }).notNull(),
    summary: text('summary').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.employeeId, t.year] }),
    check('reviews_rating_chk', sql`${t.rating} between 1 and 5`),
  ],
)
