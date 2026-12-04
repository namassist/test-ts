import type { ReactNode } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { fmt } from '~/lib/format'

/** Page numbers with ellipses: 1 … 4 5 [6] 7 8 … 200 */
function pageWindow(page: number, pageCount: number): (number | '…')[] {
  const pages = new Set([1, pageCount, page - 2, page - 1, page, page + 1, page + 2])
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  for (const p of sorted) {
    const last = out.at(-1)
    if (typeof last === 'number' && p - last > 1) out.push('…')
    out.push(p)
  }
  return out
}

const route = getRouteApi('/employees/')

/**
 * The current page comes from the URL, not from loader data, so the highlight
 * moves immediately on click (Link marks itself `aria-current="page"` when its
 * search matches the URL) instead of showing two pages selected mid-navigation.
 *
 * `exact` matters: page 1 is a default and is stripped from the URL, so with the
 * default *partial* search match the page-1 link would look active on every page.
 */
function PageLink(props: { target: number; pageCount: number; label: string; children: ReactNode }) {
  const { target, pageCount } = props
  const urlPage = route.useSearch({ select: (s) => s.page })
  return (
    <Link
      from="/employees/"
      to="."
      search={(prev) => ({ ...prev, page: target })}
      disabled={target < 1 || target > pageCount || target === urlPage}
      activeOptions={{ exact: true, includeSearch: true }}
      aria-label={props.label}
      className="page-btn"
    >
      {props.children}
    </Link>
  )
}

export function Pagination(props: { page: number; pageCount: number; pageSize: number; total: number }) {
  const { page, pageCount, pageSize, total } = props
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const common = { pageCount }

  return (
    <nav className="pagination" aria-label="Pagination">
      <p className="muted">
        Showing <strong>{fmt.number(from)}</strong>–<strong>{fmt.number(to)}</strong> of{' '}
        <strong>{fmt.number(total)}</strong>
      </p>
      <div className="pages">
        <PageLink {...common} target={page - 1} label="Previous page">
          ‹ Prev
        </PageLink>
        {pageWindow(page, pageCount).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="page-gap">
              …
            </span>
          ) : (
            <PageLink {...common} key={p} target={p} label={`Page ${p}`}>
              {p}
            </PageLink>
          ),
        )}
        <PageLink {...common} target={page + 1} label="Next page">
          Next ›
        </PageLink>
      </div>
    </nav>
  )
}
