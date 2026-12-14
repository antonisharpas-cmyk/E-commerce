/* ============================================================================
 * Admin → Customers: every customer account, newest first, 20 a page.
 * Click a column heading to sort; click a customer to open them.
 * ========================================================================== */

import Link from 'next/link'
import { guardAdmin } from '@/lib/admin'
import { customerCounts, CUSTOMER_SORTS, listCustomers, type CustomerView } from '@/lib/admin-customers'
import { pageOf, parseSort } from '@/lib/list-sort'
import { formatMoney } from '@/lib/pricing'
import { Empty, PageHead, Pagination, Pill, withParams } from '@/components/admin/ui'
import { SortableThead } from '@/components/SortHeader'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Customers' }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const TABS: { value: CustomerView; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'buyers', label: 'Have ordered' },
  { value: 'active', label: 'Active' },
  { value: 'unverified', label: 'Email not confirmed' },
  { value: 'disabled', label: 'Disabled' },
]

const when = (d: Date | null) =>
  d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Nicosia' }) : 'Not yet'

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  await guardAdmin('/admin/customers')
  const sp = await searchParams
  const view = (TABS.find((t) => t.value === one(sp.view))?.value ?? 'all') as CustomerView
  const q = one(sp.q) ?? ''
  const sort = parseSort(sp.sort, CUSTOMER_SORTS, { key: 'joined', dir: 'desc' })
  const [list, counts] = await Promise.all([listCustomers({ q, view, page: pageOf(sp.page), sort }), customerCounts()])

  return (
    <>
      <PageHead title="Customers" sub={`${counts.all} customer account${counts.all === 1 ? '' : 's'} · click one to see their orders and details`} />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <Link
              key={tab.value}
              role="tab"
              aria-selected={view === tab.value}
              href={withParams('/admin/customers', sp, { view: tab.value === 'all' ? null : tab.value, page: null })}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${view === tab.value ? 'border-ink bg-ink text-paper' : 'border-line bg-paper hover:border-ink'}`}
            >
              {tab.label}
              <span className="ml-1.5 tabular-nums opacity-70">{counts[tab.value]}</span>
            </Link>
          ))}
        </div>
        <form className="flex w-full gap-2 sm:w-auto">
          {view !== 'all' && <input type="hidden" name="view" value={view} />}
          {one(sp.sort) && <input type="hidden" name="sort" value={one(sp.sort)} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Name, email or phone"
            aria-label="Search customers"
            className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-ink sm:w-64 sm:flex-none"
          />
          <button className="rounded-xl border border-ink bg-ink px-4 py-2.5 label text-paper transition-colors hover:bg-ink-soft">Search</button>
        </form>
      </div>

      {list.rows.length === 0 ? (
        <Empty>{q || view !== 'all' ? 'Nobody matches.' : 'No customer accounts yet.'}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[60rem] text-sm">
            <SortableThead
              sort={sort}
              href={(v) => withParams('/admin/customers', sp, { sort: v, page: null })}
              cols={[
                { k: 'name', label: 'Customer' },
                { k: 'email', label: 'Email' },
                { k: 'phone', label: 'Mobile' },
                { k: 'orders', label: 'Orders', first: 'desc', right: true },
                { k: 'spent', label: 'Spent', first: 'desc', right: true },
                { k: 'joined', label: 'Joined', first: 'desc' },
                { k: 'last_login', label: 'Last sign-in', first: 'desc' },
                { k: 'status', label: 'Status' },
              ]}
            />
            <tbody className="divide-y divide-[var(--color-line)]">
              {list.rows.map((c) => (
                <tr key={c.id} className="hover:bg-paper-2">
                  <td className="px-4 py-3">
                    <Link href={`/admin/customers/${c.id}`} className="font-medium underline-offset-4 hover:underline">
                      {c.name || 'No name'}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{c.email}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{c.phone}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.orders}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatMoney(c.spentCents)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{when(c.joined)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{when(c.lastLogin)}</td>
                  <td className="px-4 py-3">
                    {!c.isActive ? (
                      <Pill tone="bad">Disabled</Pill>
                    ) : c.emailUnverified ? (
                      <Pill tone="warn">Email not confirmed</Pill>
                    ) : (
                      <Pill tone="ok">Active</Pill>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={list.page}
        pages={list.pages}
        total={list.total}
        noun={['customer', 'customers']}
        href={(p) => withParams('/admin/customers', sp, { page: p })}
      />
    </>
  )
}
