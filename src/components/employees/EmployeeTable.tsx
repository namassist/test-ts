import { Link } from '@tanstack/react-router'
import type { Employee, SortField } from '~/lib/employees.schema'
import { STATUS_LABEL } from '~/lib/employees.schema'
import { fmt } from '~/lib/format'

const COLUMNS: { key: SortField | null; label: string; align?: 'right' }[] = [
  { key: 'lastName', label: 'Employee' },
  { key: 'department', label: 'Department' },
  { key: 'title', label: 'Title' },
  { key: 'location', label: 'Location' },
  { key: null, label: 'Status' },
  { key: 'hireDate', label: 'Hired' },
  { key: 'rating', label: 'Rating', align: 'right' },
  { key: 'salary', label: 'Salary', align: 'right' },
]

export function EmployeeTable(props: {
  rows: Employee[]
  sort: SortField
  order: 'asc' | 'desc'
  busy: boolean
}) {
  const { rows, sort, order, busy } = props
  return (
    <div className="table-wrap panel" aria-busy={busy} data-busy={busy || undefined}>
      <table className="table">
        <thead>
          <tr>
            {COLUMNS.map((col) => {
              const active = col.key === sort
              return (
                <th
                  key={col.label}
                  className={col.align === 'right' ? 'num' : undefined}
                  aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {col.key ? (
                    <Link
                      from="/employees/"
                      to="."
                      search={(prev) => ({
                        ...prev,
                        sort: col.key!,
                        order: active && order === 'asc' ? 'desc' : 'asc',
                        page: 1,
                      })}
                      className={active ? 'sort active' : 'sort'}
                    >
                      {col.label}
                      <span className="sort-icon" aria-hidden>
                        {active ? (order === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    </Link>
                  ) : (
                    col.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={COLUMNS.length} className="empty">
                No employees match these filters.
              </td>
            </tr>
          ) : (
            rows.map((e) => (
              <tr key={e.id}>
                <td>
                  <Link to="/employees/$employeeId" params={{ employeeId: e.id }} className="person">
                    <span className="avatar" aria-hidden>
                      {e.firstName[0]}
                      {e.lastName[0]}
                    </span>
                    <span>
                      <strong>
                        {e.firstName} {e.lastName}
                      </strong>
                      <small className="muted mono">{e.id}</small>
                    </span>
                  </Link>
                </td>
                <td>{e.department}</td>
                <td>
                  {e.title} <span className="muted">· {e.level}</span>
                </td>
                <td>{e.location}</td>
                <td>
                  <span className={`badge badge-${e.status}`}>{STATUS_LABEL[e.status]}</span>
                </td>
                <td className="nowrap">{fmt.date(e.hireDate)}</td>
                <td className="num">{e.rating.toFixed(1)}</td>
                <td className="num mono">{fmt.money(e.salary)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
