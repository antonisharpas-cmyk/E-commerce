/* ============================================================================
 * One order, for the customer: guests through the private link in their
 * email (number + signature), signed-in customers through My account.
 *
 * Coming back from Stripe (?session_id=…) the page asks Stripe directly, so it
 * shows "paid" at once even before the webhook arrives.
 * ========================================================================== */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { getCurrentUser } from '@/lib/auth/session'
import { orderByNumberAndToken, orderWithItems, syncStripeSession } from '@/lib/orders'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { OrderView } from '@/components/order/OrderView'

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; number: string }>
  searchParams: Promise<{ t?: string; session_id?: string }>
}) {
  const { locale: raw, number } = await params
  const { t: token, session_id } = await searchParams
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`

  let order = await orderByNumberAndToken(decodeURIComponent(number), token)
  if (!order) {
    const user = await getCurrentUser()
    if (user) {
      const [own] = await db.select().from(orders).where(eq(orders.orderNumber, decodeURIComponent(number).toUpperCase())).limit(1)
      if (own && own.userId === user.id) order = own
    }
  }
  if (!order) notFound()

  if (session_id && order.status === 'PAYMENT_PENDING') {
    try {
      order = (await syncStripeSession(session_id)) ?? order
    } catch (err) {
      console.error('[order page] could not ask Stripe', err)
    }
  }

  const full = await orderWithItems(order.id)
  if (!full) notFound()

  return (
    <div className="container-x py-12">
      <div className="mx-auto max-w-3xl">
        <OrderView full={full} locale={locale} />
        <p className="mt-10 text-sm text-muted">
          {t('order.help')}{' '}
          <Link href={`${base}/contact`} className="text-ink underline">
            {t('footer.contact')}
          </Link>
        </p>
      </div>
    </div>
  )
}
