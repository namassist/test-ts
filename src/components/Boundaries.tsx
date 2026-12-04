import { ErrorComponent, Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'

export function DefaultCatchBoundary({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <div className="panel empty">
      <h2>Something went wrong</h2>
      <ErrorComponent error={error} />
      <button
        className="btn"
        onClick={() => {
          reset()
          void router.invalidate()
        }}
      >
        Try again
      </button>
    </div>
  )
}

export function NotFound({ children }: { children?: React.ReactNode }) {
  return (
    <div className="panel empty">
      <h2>Not found</h2>
      <p className="muted">{children ?? 'The page you are looking for does not exist.'}</p>
      <Link to="/employees" className="btn">
        Back to directory
      </Link>
    </div>
  )
}

export function PendingBar() {
  return <div className="pending-bar" role="progressbar" aria-label="Loading" />
}

export function Skeleton({ rows = 3, height = 18 }: { rows?: number; height?: number }) {
  return (
    <div className="skeleton-stack" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" style={{ height }} />
      ))}
    </div>
  )
}
