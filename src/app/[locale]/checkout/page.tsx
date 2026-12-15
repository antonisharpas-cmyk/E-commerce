/* ============================================================================
 * Checkout.
 *
 * Server-rendered summary of the bag (priced here, as on the bag page) and a
 * small client form: who you are, collect in the shop or BoxNow delivery to
 * your address, then "Pay" sends you to Stripe. Guests may check out; a
 * signed-in customer's details are filled in for them.
 * ========================================================================== */

import Link from 'next/link'
import type { Metadata } from 'next'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { addresses, deliveryOptions } from '@/db/schema'
import { BRAND, isLocale, type Locale } from '@/config/brand'
import { getTranslator } from '@/i18n/messages'
import { tField } from '@/i18n/field'
import { getCartView } from '@/lib/cart'
import { currentCart } from '@/lib/checkout-http'
import { formatMoney, quoteDelivery } from '@/lib/pricing'
import { testPaymentsAllowed } from '@/lib/orders'
import { getSetting } from '@/lib/settings'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'
import { button } from '@/components/ui'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } }

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ cancelled?: string }>
}) {
  const { locale: raw } = await params
  const { cancelled } = await searchParams
  const locale = (isLocale(raw) ? raw : BRAND.market.defaultLocale) as Locale
  const t = getTranslator(locale)
  const base = `/${locale}`

  const { user, cartId } = await currentCart()
  const view = cartId ? await getCartView(cartId, { email: user?.email ?? null, userId: user?.id ?? null, locale }) : null

  if (!view || view.isEmpty) {
    return (
      <div className="container-x grid place-items-center py-28 text-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('checkout.title')}</h1>
          <p className="mt-3 text-sm text-muted">{t('cart.empty')}</p>
          <Link href={base} className={`${button.secondary} mt-7`}>
            {t('cart.emptyCta')}
          </Link>
        </div>
      </div>
    )
  }

  const afterDiscounts = view.totals.subtotalCents - view.totals.promoCodeDiscountCents
  const [quotes, options, [saved]] = await Promise.all([
    quoteDelivery(afterDiscounts),
    db.select({ id: deliveryOptions.id, description: deliveryOptions.description }).from(deliveryOptions),
    user
      ? db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.isDefault), desc(addresses.createdAt)).limit(1)
      : Promise.resolve([] as (typeof addresses.$inferSelect)[]),
  ])
  const describe = new Map(options.map((o) => [o.id, o.description]))
  const money = (c: number) => formatMoney(c, locale, view.totals.currency)

  return (
    <div className="container-x py-10">
      <div className="mx-auto w-full max-w-6xl">
      <h1 className="text-[clamp(1.6rem,4vw,2.4rem)] font-semibold tracking-tight">{t('checkout.title')}</h1>
      {cancelled && (
        <p role="status" className="rounded-2xl mt-4 border border-line bg-paper-2 px-4 py-3 text-sm">
          {t('checkout.cancelled')}
        </p>
      )}
      <CheckoutForm
        locale={locale}
        signedIn={Boolean(user)}
        testPayments={testPaymentsAllowed()}
        payInStoreEnabled={await getSetting('pay_in_store_enabled')}
        prefill={{
          name: user ? `${user.firstName} ${user.lastName}`.trim() : '',
          email: user?.email ?? '',
          phone: user?.phone ?? '',
          address: saved ? { line1: saved.line1, line2: saved.line2 ?? '', city: saved.city, postalCode: saved.postalCode } : null,
        }}
        options={quotes.map((q) => ({
          id: q.optionId,
          kind: q.kind,
          name: tField(q.name, locale),
          description: describe.get(q.optionId) ? tField(describe.get(q.optionId)!, locale) : '',
          priceCents: q.priceCents,
          baseCents: q.baseCents,
          isFree: q.isFree,
          spendMoreForFreeCents: q.spendMoreForFreeCents,
        }))}
        summary={{
          lines: view.lines.map((l) => ({
            key: l.variantId,
            name: tField(l.productName, locale),
            detail: [l.colorName ? tField(l.colorName, locale) : null, l.size].filter(Boolean).join(' · '),
            quantity: l.quantity,
            image: l.imageUrl,
            price: money(l.lineFinalCents),
            available: l.isAvailable,
          })),
          listTotal: view.totals.listTotalCents,
          promotionDiscount: view.totals.promotionDiscountCents,
          promoCode: view.totals.promoCode ? { code: view.totals.promoCode.code, discount: view.totals.promoCodeDiscountCents } : null,
          subtotalAfterDiscounts: afterDiscounts,
          vatRateBp: view.totals.vatRateBp,
          currency: view.totals.currency,
          promoCodeError: view.promoCodeError?.message ?? null,
        }}
      />
      </div>
    </div>
  )
}
