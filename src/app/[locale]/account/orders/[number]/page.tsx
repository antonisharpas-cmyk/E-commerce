/* My account → My orders → one order: where it is (progress), delivery,
   items and totals — inside the account, with a way back. */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { and, eq } from 'drizzle-orm'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { orderWithItems } from '@/lib/orders'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { OrderView } from '@/components/order/OrderView'
import { OpenChatButton } from '@/components/OpenChatButton'

export const metadata: Metadata = { title: 'Order', robots: { index: false, follow: false } }

export default async function AccountOrder({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale: raw, number } = await params
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const user = (await getCurrentUser())!
  /* Only the customer's own order — anyone else's number is simply not found. */
  const [own] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.orderNumber, decodeURIComponent(number).toUpperCase()), eq(orders.userId, user.id)))
    .limit(1)
  if (!own) notFound()
  const full = await orderWithItems(own.id)
  if (!full) notFound()

  return (
    <>
      <Link href={`/${locale}/account/orders`} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
        ← {t('account.orders')}
      </Link>
      <div className="mt-4 rounded-2xl border border-line bg-paper p-5 sm:p-8">
        <OrderView full={full} locale={locale} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-paper px-5 py-4 text-sm">
        <span className="text-muted">{t('order.help')}</span>
        <OpenChatButton
          label={t('helpdesk.chat')}
          message={`${t('order.number')} ${full.order.orderNumber}`}
          className="rounded-full bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-ink-soft"
        />
      </div>
    </>
  )
}
