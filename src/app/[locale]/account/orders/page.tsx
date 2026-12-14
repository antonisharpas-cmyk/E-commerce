/* My account → My orders: 15 a page, newest first, sortable by column. */

import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { ACCOUNT_ORDER_SORTS, ordersForUser } from '@/lib/orders'
import { StatusPill } from '@/components/order/StatusPill'
import { pageOf, parseSort } from '@/lib/list-sort'
import { SortHeader, ariaSort } from '@/components/SortHeader'
import { formatMoney } from '@/lib/pricing'
import type { MessageKey } from '@/i18n/messages'

export const metadata: Metadata = {
  title: 'My orders',
  robots: { index: false, follow: false },
}

export default async function AccountOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { locale: raw } = await params
  const sp = await searchParams
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`

  const user = await getCurrentUser()
  /* Send them to sign in, and back here afterwards. */
  if (!user) redirect(`${base}/sign-in?next=${encodeURIComponent(`${base}/account/orders`)}`)
  const sort = parseSort(sp.sort, ACCOUNT_ORDER_SORTS, { key: 'date', dir: 'desc' })
  const orders = await ordersForUser(user.id, { page: pageOf(sp.page), sort })
  const link = (changes: { sort?: string; page?: number }) => {
    const q = new URLSearchParams()
    const s = changes.sort ?? (typeof sp.sort === 'string' ? sp.sort : '')
    if (s) q.set('sort', s)
    if (changes.page && changes.page > 1) q.set('page', String(changes.page))
    const qs = q.toString()
    return `${base}/account/orders${qs ? `?${qs}` : ''}`
  }
  const COLS: { k: (typeof ACCOUNT_ORDER_SORTS)[number]; label: MessageKey; first: 'asc' | 'desc'; right?: boolean }[] = [
    { k: 'number', label: 'account.col.order', first: 'asc' },
    { k: 'date', label: 'account.col.date', first: 'desc' },
    { k: 'total', label: 'account.col.total', first: 'desc', right: true },
    { k: 'status', label: 'account.col.status', first: 'asc' },
  ]
  const date = (d: Date) => d.toLocaleDateString(locale === 'el' ? 'el-GR' : locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
        <h1 className="text-2xl font-semibold tracking-tight">{t('account.orders')}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">{t('account.ordersSub')}</p>
        {orders.total === 0 ? (
          <p className="text-sm text-muted">{t('account.noOrders')}</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-line bg-paper px-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    {COLS.map((c) => (
                      <th
                        key={c.k}
                        aria-sort={ariaSort(sort, c.k)}
                        className={`label py-3 pr-3 font-normal text-muted last:pr-0 ${c.right ? 'text-right' : ''}`}
                      >
                        <SortHeader
                          label={t(c.label)}
                          k={c.k}
                          sort={sort}
                          first={c.first}
                          align={c.right ? 'right' : 'left'}
                          href={(v) => link({ sort: v })}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {orders.rows.map((o) => (
                    <tr key={o.id} className="group cursor-pointer transition-colors hover:bg-paper-2">
                      {/* The whole row opens the order: every cell is the same link. */}
                      <td className="pr-3">
                        <Link href={`${base}/account/orders/${encodeURIComponent(o.orderNumber)}`} className="block py-3.5 font-medium underline-offset-4 group-hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap pr-3 text-muted">
                        <Link href={`${base}/account/orders/${encodeURIComponent(o.orderNumber)}`} tabIndex={-1} className="block py-3.5">{date(o.createdAt)}</Link>
                      </td>
                      <td className="whitespace-nowrap pr-3 text-right tabular-nums">
                        <Link href={`${base}/account/orders/${encodeURIComponent(o.orderNumber)}`} tabIndex={-1} className="block py-3.5">{formatMoney(o.totalCents, locale, o.currency)}</Link>
                      </td>
                      <td>
                        <Link href={`${base}/account/orders/${encodeURIComponent(o.orderNumber)}`} tabIndex={-1} className="flex items-center justify-between gap-2 py-3.5">
                          <StatusPill status={o.status} label={t(`status.${o.status}` as MessageKey)} />
                          <span aria-hidden className="text-muted transition-transform group-hover:translate-x-0.5">›</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {orders.pages > 1 && (
              <nav aria-label={t('account.orders')} className="mt-4 flex items-center justify-between gap-3 text-sm">
                <span className="text-muted">{t('list.page', { page: orders.page, total: orders.pages })}</span>
                <span className="flex gap-2">
                  {orders.page > 1 && (
                    <Link href={link({ page: orders.page - 1 })} scroll={false} className="rounded-full border border-line bg-paper px-4 py-2 hover:border-ink" rel="prev">
                      ← {t('list.previous')}
                    </Link>
                  )}
                  {orders.page < orders.pages && (
                    <Link href={link({ page: orders.page + 1 })} scroll={false} className="rounded-full border border-line bg-paper px-4 py-2 hover:border-ink" rel="next">
                      {t('list.next')} →
                    </Link>
                  )}
                </span>
              </nav>
            )}
          </>
        )}

    </>
  )
}
