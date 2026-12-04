import { useEffect, useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import {
  DEPARTMENTS,
  LEVELS,
  LOCATIONS,
  PAGE_SIZES,
  STATUSES,
  STATUS_LABEL,
  type EmployeeSearch,
} from '~/lib/employees.schema'

const route = getRouteApi('/employees/')

/** Debounce a value so typing doesn't fire a navigation per keystroke. */
function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/** Local draft for a text input that stays in sync when the URL changes externally. */
function useUrlDraft(urlValue: string) {
  const [draft, setDraft] = useState(urlValue)
  const [prevUrl, setPrevUrl] = useState(urlValue)
  if (urlValue !== prevUrl) {
    setPrevUrl(urlValue)
    setDraft(urlValue)
  }
  return [draft, setDraft] as const
}

const toNumber = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, ''))
  return s.trim() === '' || !Number.isFinite(n) ? undefined : n
}

export function EmployeeFilters() {
  const search = route.useSearch()
  const navigate = route.useNavigate()

  // Every filter change resets to page 1 and replaces the history entry for
  // keystrokes (so Back doesn't step through every character typed).
  const update = (patch: Partial<EmployeeSearch>, replace = false) =>
    navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), replace })

  const [q, setQ] = useUrlDraft(search.q ?? '')
  const [minSalary, setMinSalary] = useUrlDraft(search.minSalary?.toString() ?? '')
  const [maxSalary, setMaxSalary] = useUrlDraft(search.maxSalary?.toString() ?? '')

  const debouncedQ = useDebounced(q, 300)
  const debouncedMin = useDebounced(minSalary, 400)
  const debouncedMax = useDebounced(maxSalary, 400)

  useEffect(() => {
    const next = debouncedQ.trim() || undefined
    if (next !== search.q) update({ q: next }, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ])

  useEffect(() => {
    const min = toNumber(debouncedMin)
    const max = toNumber(debouncedMax)
    if (min !== search.minSalary || max !== search.maxSalary) update({ minSalary: min, maxSalary: max }, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedMin, debouncedMax])

  const hasFilters =
    !!search.q || !!search.department || !!search.status || !!search.location || !!search.level ||
    search.minSalary !== undefined || search.maxSalary !== undefined

  return (
    <form className="filters panel" role="search" onSubmit={(e) => e.preventDefault()}>
      <label className="field field-grow">
        <span>Search</span>
        <input
          type="search"
          placeholder="Name, email, title or EMP-00042"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      <Select
        label="Department"
        value={search.department}
        options={DEPARTMENTS}
        onChange={(department) => update({ department })}
      />
      <Select
        label="Status"
        value={search.status}
        options={STATUSES}
        format={(s) => STATUS_LABEL[s]}
        onChange={(status) => update({ status })}
      />
      <Select
        label="Location"
        value={search.location}
        options={LOCATIONS}
        onChange={(location) => update({ location })}
      />
      <Select label="Level" value={search.level} options={LEVELS} onChange={(level) => update({ level })} />

      <label className="field field-money">
        <span>Min salary</span>
        <input inputMode="numeric" placeholder="0" value={minSalary} onChange={(e) => setMinSalary(e.target.value)} />
      </label>
      <label className="field field-money">
        <span>Max salary</span>
        <input inputMode="numeric" placeholder="∞" value={maxSalary} onChange={(e) => setMaxSalary(e.target.value)} />
      </label>

      <label className="field">
        <span>Per page</span>
        <select
          value={search.pageSize}
          onChange={(e) => update({ pageSize: Number(e.target.value) as EmployeeSearch['pageSize'] })}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      {hasFilters && (
        <Link
          from="/employees/"
          to="."
          search={({ sort, order, pageSize }) => ({ sort, order, pageSize })}
          className="btn btn-ghost reset"
        >
          Clear filters
        </Link>
      )}
    </form>
  )
}

function Select<T extends string>(props: {
  label: string
  value: T | undefined
  options: readonly T[]
  format?: (v: T) => string
  onChange: (v: T | undefined) => void
}) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <select
        value={props.value ?? ''}
        onChange={(e) => props.onChange((e.target.value || undefined) as T | undefined)}
      >
        <option value="">All</option>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {props.format ? props.format(o) : o}
          </option>
        ))}
      </select>
    </label>
  )
}
