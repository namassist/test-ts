/**
 * CLIENT-ONLY browser storage helpers.
 *
 * `createClientOnlyFn` is the explicit boundary for isomorphic modules: these
 * functions can be *imported* by SSR'd routes (e.g. called from an effect), but
 * on the server their bodies are stripped and calling them throws.
 */
import { createClientOnlyFn } from '@tanstack/react-start'

export type Density = 'comfortable' | 'compact'

export interface Preferences {
  density: Density
}

export interface RecentEmployee {
  id: string
  name: string
  title: string
  viewedAt: number
}

const PREFS_KEY = 'staffbook:prefs'
const RECENT_KEY = 'staffbook:recent'
const DEFAULT_PREFS: Preferences = { density: 'comfortable' }

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export const readPreferences = createClientOnlyFn(
  (): Preferences => ({ ...DEFAULT_PREFS, ...readJson<Partial<Preferences>>(PREFS_KEY, {}) }),
)

export const writePreferences = createClientOnlyFn((prefs: Preferences) => {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  applyPreferences(prefs)
})

export const applyPreferences = createClientOnlyFn((prefs: Preferences) => {
  document.documentElement.dataset.density = prefs.density
})

export const readRecentEmployees = createClientOnlyFn((): RecentEmployee[] => readJson(RECENT_KEY, []))

export const pushRecentEmployee = createClientOnlyFn((entry: Omit<RecentEmployee, 'viewedAt'>) => {
  const list = readJson<RecentEmployee[]>(RECENT_KEY, []).filter((r) => r.id !== entry.id)
  list.unshift({ ...entry, viewedAt: Date.now() })
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 10)))
})

export const clearRecentEmployees = createClientOnlyFn(() => localStorage.removeItem(RECENT_KEY))
