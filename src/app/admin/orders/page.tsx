/* ============================================================================
 * Admin → Orders: every paid order, newest first.
 *
 * "To do" is what needs a person: paid and not yet delivered or collected.
 * Unpaid checkout attempts are not orders and never appear here.
 * ========================================================================== */

import Link from 'next/link'
import { guardAdmin } from '@/lib/admin'
import { ADMIN_ORDER_SORTS, listOrders, orderCounts } from '@/lib/orders'
import { pageOf, parseSort } from '@/lib/list-sort'
import { SortHeader, ariaSort } from '@/components/SortHeader'
import { formatMoney } from '@/lib/pricing'
import { STATUS_LABEL, statusTone } from '@/lib/order-labels'
import { Empty, PageHead, Pagination, Pill, withParams } from '@/components/admin/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Orders' }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const TABS = [
  { value: 'OPEN', label: 'To do' },
  { value: '', label: 'All' },
  { value: 'PAID', label: 'New' },
  { value: 'PROCESSING', label: 'Preparing' },
  { value: 'READY_FOR_PICKUP', label: 'Ready to collect' },
  { value: 'SHIPPED', label: 'Sent' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  await guardAdmin('/admin/orders')
  const sp = await searchParams
  const status = one(sp.status) ?? 'OPEN'
  const q = one(sp.q) ?? ''
  const sort = parseSort(sp.sort, ADMIN_ORDER_SORTS, { key: 'placed', dir: 'desc' })
  const [list, counts] = await Promise.all([listOrders({ status, q, page: pageOf(sp.page), sort }), orderCounts()])
  const sortHref = (v: string) => withParams('/admin/orders', sp, { sort: v, page: null })
  const COLS: { k: (typeof ADMIN_ORDER_SORTS)[number]; label: string; first: 'asc' | 'desc' }[] = [
    { k: 'number', label: 'Order', first: 'asc' },
    { k: 'customer', label: 'Customer', first: 'asc' },
    { k: 'delivery', label: 'Delivery', first: 'asc' },
    { k: 'total', label: 'Total', first: 'desc' },
    { k: 'status', label: 'Status', first: 'asc' },
    { k: 'placed', label: 'Placed', first: 'desc' },
  ]
  const open = (counts.PAID ?? 0) + (counts.PROCESSING ?? 0) + (counts.READY_FOR_PICKUP ?? 0) + (counts.SHIPPED ?? 0)
  const when = (d: Date) => d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Nicosia' })

  return (
    <>
      <PageHead title="Orders" sub="Paid orders from the shop. Move each one along; every step emails the customer." />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const n = tab.value === 'OPEN' ? open : tab.value ? counts[tab.value] : undefined
            return (
              <Link
                key={tab.value || 'all'}
                role="tab"
                aria-selected={status === tab.value}
                href={withParams('/admin/orders', sp, { status: tab.value === 'OPEN' ? null : tab.value || 'ALL', page: null })}
                className={`rounded-full border px-4 py-2 text-sm transition-colors ${status === tab.value || (tab.value === '' && status === 'ALL') ? 'border-ink bg-ink text-paper' : 'border-line bg-paper hover:border-ink'}`}
              >
                {tab.label}
                {n ? <span className="ml-1.5 tabular-nums opacity-70">{n}</span> : null}
              </Link>
            )
          })}
        </div>
        <form className="flex w-full gap-2 sm:w-auto">
          {status !== 'OPEN' && <input type="hidden" name="status" value={status} />}
          {one(sp.sort) && <input type="hidden" name="sort" value={one(sp.sort)} />}
          <input type="search" name="q" defaultValue={q} placeholder="Number, name, email, phone" aria-label="Search orders" className="min-w-0 flex-1 sm:w-64 sm:flex-none rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-ink" />
          <button className="rounded-xl border border-ink bg-ink px-4 py-2.5 label text-paper transition-colors hover:bg-ink-soft">Search</button>
        </form>
      </div>

      {list.rows.length === 0 ? (
        <Empty>{q ? 'No order matches.' : status === 'OPEN' ? 'Nothing to do, every paid order has been delivered or collected.' : 'No orders here yet.'}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                {COLS.map((c) => (
                  <th key={c.k} aria-sort={ariaSort(sort, c.k)} className="label px-4 py-3 text-muted">
                    <SortHeader label={c.label} k={c.k} sort={sort} first={c.first} href={sortHref} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)]">
              {list.rows.map((o) => (
                <tr key={o.id} className="hover:bg-paper-2">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">{o.orderNumber}</Link>
                    {o.adminNote && /stock|differs|check this/i.test(o.adminNote) && <span className="ml-2 text-xs text-sale">needs a look</span>}
                  </td>
                  <td className="px-4 py-3">{o.customerName}<span className="block text-xs text-muted">{o.email}</span></td>
                  <td className="px-4 py-3 text-muted">
                    {o.deliveryKind === 'PICKUP' ? 'Collect in store' : 'BOX NOW'}
                    {o.paymentMethod === 'IN_STORE' && (
                      <span className={`mt-0.5 block text-xs ${o.paidAt ? 'text-muted' : 'font-medium text-amber-700'}`}>{o.paidAt ? 'Paid at the store' : 'Pay at the store'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatMoney(o.totalCents)}</td>
                  <td className="px-4 py-3"><Pill tone={statusTone(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</Pill></td>
                  <td className="px-4 py-3 text-muted">{when(o.paymentMethod === 'IN_STORE' ? o.createdAt : (o.paidAt ?? o.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={list.page} pages={list.pages} total={list.total} noun={['order', 'orders']} href={(p) => withParams('/admin/orders', sp, { page: p })} />
    </>
  )
}
