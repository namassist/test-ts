/**
 * Seeds 5,000 deterministic employees + review history.
 *
 *   npm run db:seed              wipe + reload (dev)
 *   tsx scripts/seed.ts --if-empty
 *                                only seed when `employees` is empty; never wipes.
 *                                Used by the Dokploy stack, gated by SEED_DEMO_DATA=true.
 *
 * Refuses to run with NODE_ENV=production unless SEED_ALLOW_PRODUCTION=1.
 */
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { sql } from 'drizzle-orm'
import { employees, performanceReviews } from '../src/server/db/schema'
import {
  DEPARTMENTS,
  LEVELS,
  LOCATIONS,
  type Department,
  type EmployeeStatus,
} from '../src/lib/employees.schema'

const TOTAL = Number(process.env.SEED_COUNT ?? 5000)
const IF_EMPTY = process.argv.includes('--if-empty')

if (IF_EMPTY && process.env.SEED_DEMO_DATA !== 'true') {
  console.log('• demo seed skipped (set SEED_DEMO_DATA=true to enable)')
  process.exit(0)
}

if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PRODUCTION !== '1') {
  console.error('Refusing to seed with NODE_ENV=production (set SEED_ALLOW_PRODUCTION=1 to override).')
  process.exit(1)
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST_NAMES = [
  'Aisha', 'Budi', 'Chen', 'Dewi', 'Elena', 'Farhan', 'Grace', 'Hiro', 'Indah', 'James',
  'Kenji', 'Laila', 'Mateo', 'Nadia', 'Omar', 'Priya', 'Quinn', 'Rizky', 'Sofia', 'Tomas',
  'Umar', 'Valerie', 'Wei', 'Ximena', 'Yusuf', 'Zara', 'Ana', 'Bayu', 'Clara', 'Dimas',
  'Eka', 'Felix', 'Gita', 'Hana', 'Ivan', 'Jasmine', 'Kevin', 'Lina', 'Marco', 'Nina',
  'Oscar', 'Putri', 'Rafael', 'Sari', 'Taro', 'Utami', 'Victor', 'Wulan', 'Yuki', 'Zeno',
]
const LAST_NAMES = [
  'Anderson', 'Basri', 'Chandra', 'Dubois', 'Effendi', 'Fischer', 'Gunawan', 'Hartono',
  'Ito', 'Johnson', 'Kusuma', 'Lim', 'Martinez', 'Nakamura', 'Oliveira', 'Pratama',
  'Quintero', 'Rahman', 'Santoso', 'Tanaka', 'Utomo', 'Vargas', 'Wijaya', 'Xu', 'Yamada',
  'Zhang', 'Brown', 'Costa', 'Darmawan', 'Evans', 'Fujita', 'Garcia', 'Halim', 'Iskandar',
  'Kim', 'Lestari', 'Müller', 'Nguyen', 'Park', 'Rossi', 'Saputra', 'Taylor', 'Wang',
]
const TITLES: Record<Department, readonly string[]> = {
  Engineering: ['Software Engineer', 'Senior Software Engineer', 'Staff Engineer', 'Engineering Manager', 'SRE', 'QA Engineer'],
  Product: ['Product Manager', 'Senior Product Manager', 'Product Analyst', 'Group PM'],
  Design: ['Product Designer', 'Senior Designer', 'UX Researcher', 'Design Lead'],
  Marketing: ['Marketing Specialist', 'Content Strategist', 'Growth Manager', 'Brand Lead'],
  Sales: ['Account Executive', 'Sales Development Rep', 'Account Manager', 'Sales Director'],
  Finance: ['Financial Analyst', 'Accountant', 'Controller', 'FP&A Manager'],
  People: ['Recruiter', 'HR Business Partner', 'People Ops Specialist', 'Head of Talent'],
  Legal: ['Legal Counsel', 'Paralegal', 'Compliance Officer'],
  Support: ['Support Specialist', 'Support Engineer', 'Support Team Lead'],
  Operations: ['Operations Analyst', 'Program Manager', 'Office Manager', 'BizOps Lead'],
}
const BASE_SALARY: Record<Department, number> = {
  Engineering: 95_000, Product: 90_000, Design: 80_000, Marketing: 65_000, Sales: 60_000,
  Finance: 72_000, People: 60_000, Legal: 98_000, Support: 48_000, Operations: 58_000,
}
const REVIEW_SUMMARIES = [
  'Consistently exceeded goals and mentored peers.',
  'Solid delivery; focus next year on cross-team visibility.',
  'Met expectations across all objectives.',
  'Strong technical ownership of key initiatives.',
  'Needs improvement on planning and estimation.',
  'Great collaborator; drove a major process improvement.',
]

const pick = <T,>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)]!
const rating = (rand: () => number) => Math.round((2 + rand() * 3) * 10) / 10

function generate(count: number) {
  const rand = mulberry32(20_261_204)
  const rows: (typeof employees.$inferInsert)[] = []
  const reviews: (typeof performanceReviews.$inferInsert)[] = []
  const managersByDept = new Map<Department, string[]>()
  const start = Date.UTC(2012, 0, 1)
  const end = Date.UTC(2026, 10, 30)

  for (let i = 1; i <= count; i++) {
    const firstName = pick(rand, FIRST_NAMES)
    const lastName = pick(rand, LAST_NAMES)
    const department = pick(rand, DEPARTMENTS)
    const levelIdx = Math.min(LEVELS.length - 1, Math.floor(rand() ** 1.6 * LEVELS.length))
    const roll = rand()
    const status: EmployeeStatus = roll < 0.82 ? 'active' : roll < 0.9 ? 'probation' : roll < 0.95 ? 'on_leave' : 'terminated'
    const id = `EMP-${String(i).padStart(5, '0')}`
    const managers = managersByDept.get(department) ?? []
    // Managers always have a lower id, so inserting in order satisfies the FK.
    const managerId = levelIdx < 4 && managers.length ? pick(rand, managers) : null
    if (levelIdx >= 4) managersByDept.set(department, [...managers, id])
    const hireDate = new Date(start + rand() * (end - start)).toISOString().slice(0, 10)

    rows.push({
      id,
      firstName,
      lastName,
      email: `${firstName}.${lastName}.${i}@example.com`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
      department,
      title: pick(rand, TITLES[department]),
      level: LEVELS[levelIdx]!,
      location: pick(rand, LOCATIONS),
      status,
      salary: Math.round((BASE_SALARY[department] * (1 + levelIdx * 0.22) * (0.85 + rand() * 0.3)) / 500) * 500,
      hireDate,
      rating: rating(rand),
      managerId,
    })

    const rr = mulberry32(i * 7919)
    for (let year = Math.max(Number(hireDate.slice(0, 4)) + 1, 2015); year <= 2025; year++) {
      reviews.push({ employeeId: id, year, rating: rating(rr), summary: pick(rr, REVIEW_SUMMARIES) })
    }
  }
  return { rows, reviews }
}

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is required')
  const client = postgres(url, { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  const t0 = Date.now()

  if (IF_EMPTY) {
    const [row] = await client<{ n: number }[]>`select count(*)::int as n from employees`
    const n = row?.n ?? 0
    if (n > 0) {
      console.log(`• demo seed skipped: employees already has ${n} rows`)
      await client.end()
      return
    }
  }
  const { rows, reviews } = generate(TOTAL)

  await db.transaction(async (tx) => {
    await tx.execute(sql`truncate table ${performanceReviews}, ${employees}`)
    for (let i = 0; i < rows.length; i += 1000) await tx.insert(employees).values(rows.slice(i, i + 1000))
    for (let i = 0; i < reviews.length; i += 2000) await tx.insert(performanceReviews).values(reviews.slice(i, i + 2000))
  })
  await client`analyze employees, performance_reviews`
  await client.end()
  console.log(`✓ seeded ${rows.length} employees and ${reviews.length} reviews in ${Date.now() - t0}ms`)
}

main().catch((err) => {
  console.error('✗ seed failed:', err)
  process.exit(1)
})
