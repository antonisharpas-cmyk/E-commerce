/* A column heading that sorts its list: click once to sort by it, again to
 * reverse. A plain link (?sort=key-dir), so it works instantly with
 * client-side navigation, keeps every other filter, and needs no script.
 * Server component — for lists rendered on the server. */

import Link from 'next/link'
import { nextSort, sortValue, type Sort, type SortDir } from '@/lib/list-sort'

export function SortHeader({
  label,
  k,
  sort,
  href,
  first = 'asc',
  align = 'left',
  className = '',
}: {
  label: string
  k: string
  sort: Sort
  /** The list's address with `sort` set to this value (and page reset). */
  href: (sortValue: string) => string
  first?: SortDir
  align?: 'left' | 'right'
  className?: string
}) {
  const active = sort.key === k
  const arrow = active ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'
  return (
    <Link
      href={href(sortValue(nextSort(sort, k, first)))}
      scroll={false}
      title={`Sort by ${label.toLowerCase()}`}
      className={`group inline-flex items-center gap-1 whitespace-nowrap hover:text-ink ${active ? 'text-ink' : ''} ${
        align === 'right' ? 'flex-row-reverse' : ''
      } ${className}`}
    >
      <span>{label}</span>
      <span aria-hidden className={active ? '' : 'opacity-30 group-hover:opacity-70'}>
        {arrow}
      </span>
    </Link>
  )
}

/** aria-sort for the <th> that holds a SortHeader. */
export const ariaSort = (sort: Sort, k: string) =>
  sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined

export type SortCol = { k?: string; label: string; first?: SortDir; right?: boolean }

/** A whole <thead> of SortHeaders. Columns without `k` are plain text. */
export function SortableThead({
  cols,
  sort,
  href,
  thClass = 'label px-4 py-3 text-muted',
}: {
  cols: SortCol[]
  sort: Sort
  href: (sortValue: string) => string
  thClass?: string
}) {
  return (
    <thead>
      <tr className="border-b border-line text-left">
        {cols.map((c) => (
          <th
            key={c.k ?? c.label}
            aria-sort={c.k ? ariaSort(sort, c.k) : undefined}
            className={`${thClass} ${c.right ? 'text-right' : ''}`}
          >
            {c.k ? (
              <SortHeader label={c.label} k={c.k} sort={sort} first={c.first} align={c.right ? 'right' : 'left'} href={href} />
            ) : (
              c.label
            )}
          </th>
        ))}
      </tr>
    </thead>
  )
}
