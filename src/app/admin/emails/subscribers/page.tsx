/* ============================================================================
 * Marketing & Emails → Subscribers: who may receive marketing email.
 *
 * Only CONFIRMED subscribers (double opt-in, with the consent time recorded)
 * ever receive a mailing or an abandoned-bag reminder. Pending people have
 * not clicked the link yet; unsubscribed people are kept, with the date, so
 * the shop can show it stopped — and are never mailed again unless they sign
 * up afresh. Unsubscribing needs no login: every marketing email carries a
 * one-click link.
 * ========================================================================== */

import Link from 'next/link'
import { guardAdmin } from '@/lib/admin'
import { listSubscribers, newsletterStats, SUBSCRIBER_SORTS } from '@/lib/newsletter'
import { pageOf, parseSort } from '@/lib/list-sort'
import { SortableThead } from '@/components/SortHeader'
import { Empty, Pagination, Pill, Stat, withParams } from '@/components/admin/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Subscribers' }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const when = (d: Date | null) =>
  d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not yet'

const STATUS_TABS = [
  { value: '', label: 'Everyone' },
  { value: 'SUBSCRIBED', label: 'Confirmed' },
  { value: 'PENDING', label: 'Waiting to confirm' },
  { value: 'UNSUBSCRIBED', label: 'Unsubscribed' },
]

export default async function SubscribersPage({ searchParams }: { searchParams: Promise<SP> }) {
  await guardAdmin('/admin/emails/subscribers')
  const sp = await searchParams
  const status = one(sp.status) ?? ''
  const q = one(sp.q) ?? ''
  const sort = parseSort(sp.sort, SUBSCRIBER_SORTS, { key: 'changed', dir: 'desc' })
  const [stats, list] = await Promise.all([newsletterStats(), listSubscribers({ status, q, page: pageOf(sp.page), sort })])

  return (
    <>
      <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Confirmed subscribers" value={stats.subscribed} />
        <Stat label="New in the last 30 days" value={stats.newLast30Days} />
        <Stat label="Waiting to confirm" value={stats.pending} />
        <Stat label="Unsubscribed" value={stats.unsubscribed} />
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Subscribers</h2>
          <form className="flex w-full gap-2 sm:w-auto">
            {status && <input type="hidden" name="status" value={status} />}
            {typeof sp.sort === 'string' && <input type="hidden" name="sort" value={sp.sort} />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search email or name"
              aria-label="Search subscribers"
              className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-ink sm:w-64 sm:flex-none"
            />
            <button className="rounded-xl border border-ink bg-ink px-4 py-2.5 label text-paper transition-colors hover:bg-ink-soft">Search</button>
          </form>
        </div>

        <div role="tablist" className="mb-4 flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.value}
              role="tab"
              aria-selected={status === tab.value}
              href={withParams('/admin/emails/subscribers', sp, { status: tab.value || null, page: null })}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${status === tab.value ? 'border-ink bg-ink text-paper' : 'border-line bg-paper hover:border-ink'}`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {list.rows.length === 0 ? (
          <Empty>{q || status ? 'Nobody matches.' : 'No sign-ups yet. The form is on the homepage and at /newsletter.'}</Empty>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-paper">
            <table className="w-full min-w-[46rem] text-sm">
              <SortableThead
                sort={sort}
                href={(v) => withParams('/admin/emails/subscribers', sp, { sort: v, page: null })}
                cols={[
                  { k: 'email', label: 'Email' },
                  { k: 'name', label: 'Name' },
                  { k: 'status', label: 'Status' },
                  { k: 'locale', label: 'Language' },
                  { k: 'source', label: 'Joined from' },
                  { k: 'consent', label: 'Consent given', first: 'desc' },
                  { k: 'changed', label: 'Confirmed / left', first: 'desc' },
                ]}
              />
              <tbody className="divide-y divide-[var(--color-line)]">
                {list.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">{r.email}</td>
                    <td className="px-4 py-3 text-muted">{r.firstName ?? 'No name'}</td>
                    <td className="px-4 py-3">
                      {r.status === 'SUBSCRIBED' ? (
                        <Pill tone="ok">Confirmed</Pill>
                      ) : r.status === 'PENDING' ? (
                        <Pill tone="warn">Waiting</Pill>
                      ) : (
                        <Pill tone="off">Unsubscribed</Pill>
                      )}
                    </td>
                    <td className="px-4 py-3 uppercase text-muted">{r.locale}</td>
                    <td className="px-4 py-3 text-muted">{r.source.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-muted">{when(r.consentAt)}</td>
                    <td className="px-4 py-3 text-muted">
                      {r.status === 'UNSUBSCRIBED' ? `Left ${when(r.unsubscribedAt)}` : when(r.confirmedAt)}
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
          noun={['subscriber', 'subscribers']}
          href={(p) => withParams('/admin/emails/subscribers', sp, { page: p })}
        />
      </section>
    </>
  )
}
