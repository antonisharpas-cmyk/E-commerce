/* ============================================================================
 * My account → Overview: a greeting, the numbers that matter (orders, spent,
 * the latest order and where it is), and shortcuts.
 * ========================================================================== */

import Link from 'next/link'
import type { Metadata } from 'next'
import { and, eq, sql } from 'drizzle-orm'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator, type MessageKey } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { ordersForUser } from '@/lib/orders'
import { formatMoney } from '@/lib/pricing'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { StatusPill } from '@/components/order/StatusPill'

export const metadata: Metadata = { title: 'Account', robots: { index: false, follow: false } }

export default async function AccountOverview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`
  const user = (await getCurrentUser())!

  const [recent, [totals]] = await Promise.all([
    ordersForUser(user.id, { page: 1 }),
    db
      .select({
        n: sql<number>`count(*)`.mapWith(Number),
        spent: sql<number>`coalesce(sum(${orders.totalCents}), 0)`.mapWith(Number),
      })
      .from(orders)
      .where(and(eq(orders.userId, user.id), sql`${orders.status} not in ('PENDING', 'PAYMENT_PENDING', 'CANCELLED', 'REFUNDED')`)),
  ])
  const latest = recent.rows[0]
  const date = (d: Date) =>
    d.toLocaleDateString(locale === 'el' ? 'el-GR' : locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  const card = 'rounded-2xl border border-line bg-paper p-5'
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t('account.hello', { name: user.firstName || '' })}</h1>
      <p className="mt-1 text-sm text-muted">{t('account.overviewSub')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className={card}>
          <p className="label text-muted">{t('account.stat.orders')}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{totals?.n ?? 0}</p>
        </div>
        <div className={card}>
          <p className="label text-muted">{t('account.stat.spent')}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{formatMoney(totals?.spent ?? 0, locale)}</p>
        </div>
        <div className={card}>
          <p className="label text-muted">{t('account.stat.member')}</p>
          <p className="mt-2 text-xl font-semibold">{BRAND.name}</p>
        </div>
      </div>

      <div className={`${card} mt-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="label text-muted">{t('account.latest')}</h2>
          <Link href={`${base}/account/orders`} className="text-sm underline underline-offset-4 hover:no-underline">
            {t('account.allOrders')}
          </Link>
        </div>
        {latest ? (
          <Link href={`${base}/account/orders/${encodeURIComponent(latest.orderNumber)}`} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper-2 px-4 py-4 transition-colors hover:bg-line">
            <span>
              <span className="block font-medium">{latest.orderNumber}</span>
              <span className="text-sm text-muted">{date(latest.createdAt)}</span>
            </span>
            <span className="text-right">
              <span className="block font-medium tabular-nums">{formatMoney(latest.totalCents, locale, latest.currency)}</span>
              <StatusPill status={latest.status} label={t(`status.${latest.status}` as MessageKey)} />
            </span>
          </Link>
        ) : (
          <p className="mt-4 text-sm text-muted">
            {t('account.noOrders')}{' '}
            <Link href={`${base}/new`} className="text-ink underline">
              {t('link.shop')}
            </Link>
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link href={`${base}/account/details`} className={`${card} block transition-colors hover:border-ink`}>
          <p className="font-medium">{t('account.details')}</p>
          <p className="mt-1 truncate text-sm text-muted">{user.email}</p>
          <p className="text-sm text-muted">{user.phone}</p>
        </Link>
        <Link href={`${base}/account/help`} className={`${card} block transition-colors hover:border-ink`}>
          <p className="font-medium">{t('help.title')}</p>
          <p className="mt-1 text-sm text-muted">{t('account.helpSub')}</p>
        </Link>
      </div>

      <div className="mt-8 lg:hidden">
        <SignOutButton locale={locale} />
      </div>
    </>
  )
}
