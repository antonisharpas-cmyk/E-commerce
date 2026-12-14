/* Development only, without Stripe keys: a stand-in for Stripe's payment
   page, so the whole order flow can be tried on a laptop. 404 in production
   and whenever Stripe is configured. */

import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { formatMoney } from '@/lib/pricing'
import { testPaymentsAllowed } from '@/lib/orders'
import { verifySigned } from '@/lib/signed'
import { TestPayButtons } from '@/components/checkout/TestPayButtons'

export default async function TestPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ o?: string; s?: string }>
}) {
  if (!testPaymentsAllowed()) notFound()
  const { locale: raw } = await params
  const { o, s } = await searchParams
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  if (!o || !/^[0-9a-f-]{36}$/i.test(o) || !verifySigned('test-pay', o, s)) notFound()
  const [order] = await db.select().from(orders).where(eq(orders.id, o)).limit(1)
  if (!order) notFound()
  return (
    <div className="container-x flex justify-center py-16">
      <div className="rounded-2xl w-full max-w-md border border-dashed border-amber-500 bg-amber-50/60 p-8 text-center">
        <p className="label text-amber-800">{t('checkout.testTitle')}</p>
        <p className="mt-3 text-sm text-ink-soft">{t('checkout.testBody')}</p>
        <p className="mt-6 text-3xl font-semibold">{formatMoney(order.totalCents, locale, order.currency)}</p>
        <p className="mt-1 text-xs text-muted">{order.orderNumber}</p>
        <TestPayButtons locale={locale} orderId={order.id} sig={s!} />
      </div>
    </div>
  )
}
