/* One order — status, progress, delivery, contact, items and totals. Shared
   by the order page (guests' private link) and My account → My orders. */

import { BRAND, type Locale } from '@/config/brand'
import { getTranslator, type MessageKey } from '@/i18n/messages'
import { tField } from '@/i18n/field'
import { formatMoney } from '@/lib/pricing'
import type { orderWithItems } from '@/lib/orders'
import { WaitForPayment } from '@/components/checkout/WaitForPayment'

const STEP_KEYS: Record<string, MessageKey> = {
  PAID: 'order.stepPaid',
  PROCESSING: 'order.stepPreparing',
  READY_FOR_PICKUP: 'order.stepReady',
  SHIPPED: 'order.stepShipped',
  DELIVERED: 'order.stepDelivered',
}
/* Pay at the store: no "Paid" step up front; the last step is "Collected". */
const IN_STORE_STEP_KEYS: Record<string, MessageKey> = {
  PLACED: 'order.stepPlaced',
  PROCESSING: 'order.stepPreparing',
  READY_FOR_PICKUP: 'order.stepReady',
  DELIVERED: 'order.stepCollected',
}

export function OrderView({ full, locale }: { full: NonNullable<Awaited<ReturnType<typeof orderWithItems>>>; locale: Locale }) {
  const t = getTranslator(locale)
  const { items, payment } = full
  const o = full.order
  const money = (c: number) => formatMoney(c, locale, o.currency)
  const pickup = o.deliveryKind === 'PICKUP'
  const inStore = o.paymentMethod === 'IN_STORE'
  const stepKeys = inStore ? IN_STORE_STEP_KEYS : STEP_KEYS
  const steps = inStore ? ['PLACED', 'PROCESSING', 'READY_FOR_PICKUP', 'DELIVERED'] : ['PAID', 'PROCESSING', pickup ? 'READY_FOR_PICKUP' : 'SHIPPED', 'DELIVERED']
  const reached = Math.max(steps.indexOf(o.status), inStore ? 0 : -1)
  const paidInStore = inStore && Boolean(o.paidAt) && payment?.status === 'SUCCEEDED'
  const addr = o.shippingAddress as { line1?: string; line2?: string | null; city?: string; postalCode?: string; locker?: string | null } | null
  const date = (d: Date | null) => (d ? d.toLocaleDateString(locale === 'el' ? 'el-GR' : locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '')

  return (
    <>
        {o.status === 'PAYMENT_PENDING' ? (
          <WaitForPayment locale={locale} />
        ) : o.status === 'CANCELLED' ? (
          <div>
            <p className="label text-sale">{t('order.cancelledLabel')}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{t('order.cancelledTitle', { number: o.orderNumber })}</h1>
            {payment?.status === 'REFUNDED' && <p className="mt-2 text-sm text-muted">{t('order.refunded')}</p>}
          </div>
        ) : (
          <div>
            <p className="label text-ok">{t('order.thanksLabel')}</p>
            <h1 className="mt-2 text-[clamp(1.5rem,3.5vw,2.2rem)] font-semibold tracking-tight">
              {t(inStore ? 'order.titleInStore' : 'order.title', { name: o.customerName.split(' ')[0] })}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {t('order.number')} <strong className="text-ink">{o.orderNumber}</strong> · {date(o.paidAt ?? o.createdAt)}
            </p>
            <p className="mt-1 text-sm text-muted">{t('order.emailSent', { email: o.email })}</p>
          </div>
        )}

        {o.status !== 'PAYMENT_PENDING' && o.status !== 'CANCELLED' && (
          <ol className="mt-8 grid grid-cols-4 gap-2" aria-label={t('order.progress')}>
            {steps.map((s, i) => (
              <li key={s} className="text-center">
                <span className={`block h-1.5 rounded-full ${i <= reached ? 'bg-ink' : 'bg-line'}`} />
                <span className={`mt-2 block text-[11px] ${i <= reached ? 'font-medium text-ink' : 'text-muted'}`} aria-current={i === reached ? 'step' : undefined}>
                  {t(stepKeys[s])}
                </span>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="label mb-3">{pickup ? t('order.collect') : t('order.deliverTo')}</h2>
            {pickup ? (
              <p className="text-sm leading-relaxed">
                {BRAND.contact.pickupName}
                <br />
                {BRAND.contact.addressLines.join(', ')}
                <br />
                <span className="text-muted">{BRAND.contact.openingHours}</span>
                {o.status === 'READY_FOR_PICKUP' && <span className="mt-2 block font-medium text-ok">{t('order.readyNow')}</span>}
              </p>
            ) : (
              <p className="text-sm leading-relaxed">
                {o.customerName}
                <br />
                {addr?.line1}
                {addr?.line2 ? `, ${addr.line2}` : ''}
                <br />
                {addr?.postalCode} {addr?.city}
                {addr?.locker && <span className="block text-muted">{t('checkout.locker')}: {addr.locker}</span>}
                <span className="mt-1 block text-muted">{tField(o.deliveryOptionName ?? {}, locale)}</span>
              </p>
            )}
            {o.trackingNumber && (
              <p className="mt-4 rounded-xl border border-line px-4 py-3 text-sm">
                {t('order.tracking')} <strong>{o.trackingNumber}</strong>
                {o.trackingUrl && (
                  <a href={o.trackingUrl} target="_blank" rel="noreferrer" className="ml-2 underline">
                    {t('order.trackParcel')}
                  </a>
                )}
              </p>
            )}
            {o.estimatedDeliveryFrom && o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && (
              <p className="mt-3 text-sm text-muted">{t('order.estimate', { from: date(o.estimatedDeliveryFrom), to: date(o.estimatedDeliveryTo) })}</p>
            )}
          </section>
          <section>
            <h2 className="label mb-3">{t('order.contact')}</h2>
            <p className="text-sm leading-relaxed">
              {o.customerName}
              <br />
              {o.email}
              <br />
              {o.phone}
            </p>
            {inStore && o.status !== 'CANCELLED' && (
              <p className={`mt-3 rounded-xl border px-4 py-3 text-sm ${paidInStore ? 'border-line text-muted' : 'border-ink font-medium'}`}>
                {paidInStore ? t('order.paidInStore') : t('order.payAtCollection', { amount: money(o.totalCents) })}
              </p>
            )}
            {payment?.cardLast4 && payment.provider === 'stripe' && (
              <p className="mt-3 text-sm text-muted">{t('order.paidWith', { card: `${(payment.cardBrand ?? '').toUpperCase()} •••• ${payment.cardLast4}` })}</p>
            )}
          </section>
        </div>

        <section className="mt-10">
          <h2 className="label mb-3">{t('order.items')}</h2>
          <ul className="divide-y divide-[var(--color-line)] border-y border-line">
            {items.map((i) => (
              <li key={i.id} className="flex gap-4 py-4">
                <span className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-paper-2">
                  {i.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{i.productName}</span>
                  <span className="block text-muted">{[i.colorName, i.size].filter(Boolean).join(' · ')}</span>
                  <span className="block text-muted">× {i.quantity}</span>
                </span>
                <span className="text-sm">{money(i.lineTotalCents)}</span>
              </li>
            ))}
          </ul>
          <dl className="ml-auto mt-4 max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.subtotal')}</dt>
              <dd>{money(o.subtotalCents)}</dd>
            </div>
            {o.promoCodeDiscountCents > 0 && (
              <div className="flex justify-between text-sale">
                <dt>{t('cart.promoDiscount')}</dt>
                <dd>−{money(o.promoCodeDiscountCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.delivery')}</dt>
              <dd>{o.deliveryCents ? money(o.deliveryCents) : t('cart.free')}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 font-semibold">
              <dt>{t('cart.total')}</dt>
              <dd>{money(o.totalCents)}</dd>
            </div>
            <p className="text-right text-xs text-muted">{t('cart.vatIncluded', { amount: money(o.vatCents) })}</p>
          </dl>
        </section>

    </>
  )
}
