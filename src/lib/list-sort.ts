/* ============================================================================
 * Lists everywhere (admin and My Account) share one convention:
 *
 *   · a page holds ADMIN_PAGE_SIZE (20) rows in the admin, ACCOUNT_PAGE_SIZE
 *     (15) in My Account; then Previous / Next
 *   · newest first unless the person picks another order
 *   · a click on a column heading sorts by it; a second click reverses it.
 *     The choice lives in the address (?sort=total-desc), so it survives a
 *     reload and the back button, and works without any page script.
 *
 * Only keys a list declares are accepted — the browser never sends SQL.
 * Pure: safe in server and browser code.
 * ========================================================================== */

export const ADMIN_PAGE_SIZE = 20
export const ACCOUNT_PAGE_SIZE = 15

export type SortDir = 'asc' | 'desc'
export type Sort<K extends string = string> = { key: K; dir: SortDir }

export function parseSort<K extends string>(raw: unknown, keys: readonly K[], fallback: Sort<K>): Sort<K> {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string') return fallback
  const m = /^([a-z_]+)-(asc|desc)$/.exec(value)
  if (!m || !(keys as readonly string[]).includes(m[1])) return fallback
  return { key: m[1] as K, dir: m[2] as SortDir }
}

export const sortValue = (s: Sort) => `${s.key}-${s.dir}`

/** The sort a click on `key` asks for: the same column flips direction; a
 *  new column starts with `first` (newest / largest first for dates and
 *  numbers, A→Z for text). */
export function nextSort(current: Sort, key: string, first: SortDir): Sort {
  return current.key === key ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: first }
}

export const pageOf = (raw: unknown) => {
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), 10_000) : 1
}
