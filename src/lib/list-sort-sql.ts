/* The SQL side of lib/list-sort.ts: a whitelisted ORDER BY. */

import { sql, type SQL } from 'drizzle-orm'
import type { Sort } from './list-sort'

/** `order by` for a sort the list declared, plus a stable tie-breaker so
 *  rows never jump between pages. */
export function orderBy<K extends string>(columns: Record<K, SQL>, sort: Sort<K>, tieBreak: SQL): SQL {
  const dir = sort.dir === 'asc' ? sql`asc nulls last` : sql`desc nulls last`
  return sql`${columns[sort.key]} ${dir}, ${tieBreak}`
}
