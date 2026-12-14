/* ============================================================================
 * Admin → one customer: who they are, what they bought (newest first, 20 a
 * page), their saved addresses and marketing choices, and what staff can do.
 * ========================================================================== */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { guardAdmin } from '@/lib/admin'
import { getCustomer } from '@/lib/admin-customers'
import { pageOf } from '@/lib/list-sort'
import { formatMoney } from '@/lib/pricing'
import { STATUS_LABEL, statusTone } from '@/lib/order-labels'
import { Pagination, Pill, Stat } from '@/components/admin/ui'
import { CustomerActions } from '@/components/admin/CustomerActions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Customer' }

const LANG: Record<string, string> = { en: 'English', el: 'Greek', ru: 'Russian' }
const date = (d: Date | null) =>
  d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Nicosia' }) : 'Not yet'

export default async function AdminCustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  await guardAdmin(`/admin/customers/${id}`)
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const sp = await searchParams
  const c = await getCustomer(id, { ordersPage: pageOf(sp.page) })
  if (!c) notFound()
  const name = `${c.firstName} ${c.lastName}`.trim() || c.email
  const latestConsent = c.consents[0]

  return (
    <>
      <Link href="/admin/customers" className="text-sm text-muted underline hover:text-ink">
        ← Customers
      </Link>
      <div className="mb-8 mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight">{name}</h1>
          <p className="mt-1 break-all text-sm text-muted">{c.email}</p>
        </div>
        {!c.isActive ? (
          <Pill tone="bad">Disabled</Pill>
        ) : c.emailUnverified || !c.emailVerifiedAt ? (
          <Pill tone="warn">Email not confirmed</Pill>
        ) : (
          <Pill tone="ok">Active</Pill>
        )}
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Paid orders" value={c.paidOrders} />
        <Stat label="Spent" value={formatMoney(c.spentCents)} />
        <Stat label="Customer since" value={c.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />
        <Stat label="Signed in on" value={`${c.activeSessions} device${c.activeSessions === 1 ? '' : 's'}`} />
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8">
          <section>
            <h2 className="label mb-3 text-muted">Orders</h2>
            {c.orders.length === 0 ? (
              <p className="rounded-2xl border border-line bg-paper px-4 py-6 text-sm text-muted">No orders yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-line bg-paper">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left">
                      {['Order', 'Placed', 'Delivery', 'Total', 'Status'].map((h) => (
                        <th key={h} className={`label px-4 py-3 text-muted ${h === 'Total' ? 'text-right' : ''}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-line)]">
                    {c.orders.map((o) => (
                      <tr key={o.id} className="hover:bg-paper-2">
                        <td className="px-4 py-3">
                          <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted">{date(o.createdAt)}</td>
                        <td className="px-4 py-3 text-muted">{o.deliveryKind === 'PICKUP' ? 'Collect in store' : 'BOX NOW'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatMoney(o.totalCents)}</td>
                        <td className="px-4 py-3">
                          <Pill tone={statusTone(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={c.ordersPage}
              pages={c.ordersPages}
              total={c.ordersTotal}
              noun={['order', 'orders']}
              href={(p) => `/admin/customers/${id}${p > 1 ? `?page=${p}` : ''}`}
            />
          </section>

          <section>
            <h2 className="label mb-3 text-muted">Details</h2>
            <dl className="rounded-2xl divide-y divide-[var(--color-line)] border border-line bg-paper text-sm">
              {[
                ['Email', c.email + (c.emailUnverified ? ' (to be confirmed at next sign-in)' : '')],
                ...(c.pendingEmail ? [['Changing to', `${c.pendingEmail} (waiting for their code)`]] : []),
                ['Mobile', c.phone],
                ['Language', LANG[c.locale] ?? c.locale],
                ['Last sign-in', date(c.lastLoginAt)],
                ['Newsletter', c.newsletter === 'SUBSCRIBED' ? 'Subscribed' : c.newsletter === 'PENDING' ? 'Waiting for confirmation' : c.newsletter === 'UNSUBSCRIBED' ? 'Unsubscribed' : 'Not subscribed'],
                ['Offers by email / SMS', latestConsent ? `${latestConsent.granted ? 'Yes' : 'No'}, ${latestConsent.source}, ${date(latestConsent.createdAt)}` : 'Never asked'],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="label mb-3 text-muted">Saved addresses</h2>
            {c.addresses.length === 0 ? (
              <p className="rounded-2xl border border-line bg-paper px-4 py-6 text-sm text-muted">None saved.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {c.addresses.map((a) => (
                  <li key={a.id} className="rounded-2xl border border-line bg-paper px-4 py-3 text-sm">
                    {a.isDefault && <span className="label mb-1 block text-muted">Default</span>}
                    <p className="font-medium">{a.recipientName}</p>
                    <p className="text-muted">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ''}
                      <br />
                      {a.postalCode} {a.city}, {a.country}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="rounded-2xl border border-line bg-paper p-5 xl:self-start">
          <h2 className="label mb-4 text-muted">Actions</h2>
          <CustomerActions id={c.id} email={c.email} isActive={c.isActive} />
        </aside>
      </div>
    </>
  )
}
