import { fmt } from '~/lib/format'
import type { getEmployeeStats } from '~/functions/employees.functions'

export type EmployeeStats = Awaited<ReturnType<typeof getEmployeeStats>>

export function StatsCards({ stats }: { stats: EmployeeStats }) {
  const top = stats.departments.toSorted((a, b) => b.headcount - a.headcount)[0]
  return (
    <div className="stats">
      <Stat label="Headcount (filtered)" value={fmt.number(stats.headcount)} />
      <Stat label="Annual payroll" value={fmt.compactMoney(stats.payroll)} />
      <Stat label="Average salary" value={fmt.money(stats.avgSalary)} />
      <Stat label="Active" value={fmt.percent(stats.activeShare)} />
      <Stat label="Largest department" value={top && top.headcount ? top.department : '—'} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat panel">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export function StatsSkeleton() {
  return (
    <div className="stats" aria-busy aria-label="Loading statistics">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="stat panel">
          <div className="skeleton" style={{ height: 12, width: '60%' }} />
          <div className="skeleton" style={{ height: 22, width: '80%' }} />
        </div>
      ))}
    </div>
  )
}
