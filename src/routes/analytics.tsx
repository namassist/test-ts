import { useLayoutEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { getWorkforceSummary } from '~/functions/employees.functions'
import { fmt } from '~/lib/format'
import { Skeleton } from '~/components/Boundaries'
import type { EmployeeStats } from '~/components/employees/StatsCards'

/**
 * /analytics — SSR mode: DATA-ONLY (`ssr: 'data-only'`).
 *
 * The loader runs on the server during the document request (close to the
 * data, result serialized into the HTML), but the component renders only in
 * the browser because the charts measure their container. Server HTML shows
 * the pendingComponent in the outlet; no hydration mismatch is possible.
 */
export const Route = createFileRoute('/analytics')({
  ssr: 'data-only',
  loader: () => getWorkforceSummary(),
  head: () => ({ meta: [{ title: 'Analytics — Staffbook' }] }),
  pendingComponent: () => (
    <div className="stack">
      <h1>Workforce analytics</h1>
      <div className="grid-2">
        <div className="panel"><Skeleton rows={10} height={20} /></div>
        <div className="panel"><Skeleton rows={10} height={20} /></div>
      </div>
    </div>
  ),
  component: AnalyticsPage,
})

type Dept = EmployeeStats['departments'][number]

function AnalyticsPage() {
  const stats = Route.useLoaderData()
  const [view, setView] = useState<'chart' | 'table'>('chart')

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Workforce analytics</h1>
          <p className="muted">
            {fmt.number(stats.headcount)} employees across {stats.departments.length} departments · data loaded on the
            server, charts rendered on the client.
          </p>
        </div>
        <div className="segmented" role="radiogroup" aria-label="View">
          {(['chart', 'table'] as const).map((v) => (
            <button key={v} role="radio" aria-checked={view === v} className={view === v ? 'active' : undefined} onClick={() => setView(v)}>
              {v === 'chart' ? 'Charts' : 'Table'}
            </button>
          ))}
        </div>
      </div>

      {view === 'chart' ? (
        <div className="grid-2">
          <section className="panel">
            <h2>Headcount by department</h2>
            <BarChart data={stats.departments} value={(d) => d.headcount} format={fmt.number} />
          </section>
          <section className="panel">
            <h2>Average salary by department</h2>
            <BarChart data={stats.departments} value={(d) => d.avgSalary} format={fmt.compactMoney} />
          </section>
        </div>
      ) : (
        <section className="panel table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Department</th>
                <th className="num">Headcount</th>
                <th className="num">Avg salary</th>
                <th className="num">Avg rating</th>
              </tr>
            </thead>
            <tbody>
              {stats.departments.map((d) => (
                <tr key={d.department}>
                  <td>{d.department}</td>
                  <td className="num">{fmt.number(d.headcount)}</td>
                  <td className="num mono">{fmt.money(d.avgSalary)}</td>
                  <td className="num">{d.avgRating.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}

/** Single-series horizontal bar chart. Width is measured — hence client-only rendering. */
function BarChart(props: { data: Dept[]; value: (d: Dept) => number; format: (n: number) => string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(() => ref.current?.clientWidth ?? 480)
  const [hover, setHover] = useState<{ d: Dept; x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const rows = props.data.toSorted((a, b) => props.value(b) - props.value(a))
  const labelW = 96
  const rowH = 28
  const barH = 14
  const plotW = Math.max(60, width - labelW - 8)
  const max = Math.max(1, ...rows.map(props.value))
  const ticks = niceTicks(max, plotW < 260 ? 3 : 5)
  const scaleMax = ticks.at(-1)!
  const height = rows.length * rowH + 24

  return (
    <div ref={ref} className="chart" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img" aria-label="Bar chart">
        {ticks.map((t) => {
          const x = labelW + (t / scaleMax) * plotW
          return (
            <g key={t}>
              <line x1={x} x2={x} y1={0} y2={rows.length * rowH} className="grid-line" />
              <text x={x} y={height - 6} className="axis-label" textAnchor="middle">
                {props.format(t)}
              </text>
            </g>
          )
        })}
        {rows.map((d, i) => {
          const v = props.value(d)
          const y = i * rowH
          const w = Math.max(2, (v / scaleMax) * plotW)
          const active = hover?.d.department === d.department
          return (
            <g
              key={d.department}
              onMouseMove={(e) => {
                const box = ref.current!.getBoundingClientRect()
                setHover({ d, x: e.clientX - box.left, y: e.clientY - box.top })
              }}
            >
              {/* Hit target is the whole row, larger than the mark. */}
              <rect x={0} y={y} width={width} height={rowH} fill="transparent" />
              <text x={labelW - 8} y={y + rowH / 2} className="axis-label" textAnchor="end" dominantBaseline="middle">
                {d.department}
              </text>
              <path
                d={roundedRightBar(labelW, y + (rowH - barH) / 2, w, barH, 4)}
                className={active ? 'bar active' : 'bar'}
              />
            </g>
          )
        })}
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: Math.min(hover.x + 12, width - 160), top: hover.y + 12 }}>
          <strong>{hover.d.department}</strong>
          <span>{props.format(props.value(hover.d))}</span>
        </div>
      )}
    </div>
  )
}

/** Bar anchored square at the baseline, 4px rounded data-end. */
function roundedRightBar(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`
}

function niceTicks(max: number, count: number) {
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}
