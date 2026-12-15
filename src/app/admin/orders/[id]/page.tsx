/* Admin → one order: what was bought, by whom, where it goes, the payment,
   and the next step (with the emails each step sends). */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { guardAdmin } from '@/lib/admin'
import { nextSteps, orderWithItems } from '@/lib/orders'
import { formatMoney } from '@/lib/pricing'
import { tField } from '@/i18n/field'
import { BRAND } from '@/config/brand'
import { STATUS_LABEL, statusTone } from '@/lib/order-labels'
import { OrderActions } from '@/components/admin/OrderActions'
import { Pill } from '@/components/admin/ui'

export const dynamic = 'force-dynamic'

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  await guardAdmin(`/admin/orders/${id}`)
  const full = await orderWithItems(id)
  if (!full) notFound()
  const { order: o, items, payment } = full
  const addr = o.shippingAddress as { line1?: string; line2?: string | null; city?: string; postalCode?: string; locker?: string | null } | null
  const when = (d: Date | null) => (d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Nicosia' }) : 'Not yet')
  const money = (c: number) => formatMoney(c, 'en', o.currency)
  const inStore = o.paymentMethod === 'IN_STORE'
  const PROVIDER: Record<string, string> = {
    test: 'test payment (no Stripe)',
    stripe: 'Stripe',
    in_store: 'to pay at the store',
    in_store_cash: 'cash at the store',
    in_store_card: 'card at the store',
  }

  return (
    <>
      <p className="mb-4 text-sm">
        <Link href="/admin/orders" className="text-muted underline hover:text-ink">← Orders</Link>
      </p>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{o.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">
            Placed {when(o.createdAt)} · {o.locale.toUpperCase()} · {o.userId ? 'customer account' : 'guest'}
          </p>
        </div>
        <Pill tone={statusTone(o.status)}>{STATUS_LABEL[o.status] ?? o.status}</Pill>
      </div>

      {o.adminNote && (
        <p className="rounded-2xl mb-6 whitespace-pre-line border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-sm text-amber-900">{o.adminNote}</p>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-8">
          <section className="rounded-2xl border border-line bg-paper">
            <h2 className="label border-b border-line px-5 py-3 text-muted">Items</h2>
            <ul className="divide-y divide-[var(--color-line)]">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                  <span className="h-14 w-11 shrink-0 overflow-hidden bg-paper-2">
                    {i.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{i.productName}</span>
                    <span className="text-muted">{[i.colorName, i.size, i.sku].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="tabular-nums text-muted">× {i.quantity}</span>
                  <span className="w-24 text-right tabular-nums">{money(i.lineTotalCents)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(o.subtotalCents)}</dd></div>
              {o.promoCodeDiscountCents > 0 && (
                <div className="flex justify-between"><dt className="text-muted">Promo code {(o.promoCodeSnapshot as { code?: string } | null)?.code}</dt><dd>−{money(o.promoCodeDiscountCents)}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{money(o.deliveryCents)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(o.totalCents)}</dd></div>
              <div className="flex justify-between text-xs text-muted"><dt>of which VAT</dt><dd>{money(o.vatCents)}</dd></div>
            </dl>
          </section>

          <div className="grid gap-8 md:grid-cols-2">
            <section className="rounded-2xl border border-line bg-paper p-5 text-sm">
              <h2 className="label mb-3 text-muted">Customer</h2>
              <p>{o.customerName}</p>
              <p><a href={`mailto:${o.email}`} className="underline">{o.email}</a></p>
              <p><a href={`tel:${o.phone}`} className="underline">{o.phone}</a></p>
              {o.customerNote && <p className="mt-3 whitespace-pre-line border-l-2 border-ink pl-3 text-muted">{o.customerNote}</p>}
            </section>
            <section className="rounded-2xl border border-line bg-paper p-5 text-sm">
              <h2 className="label mb-3 text-muted">{o.deliveryKind === 'PICKUP' ? 'Collect in store' : 'BOX NOW delivery'}</h2>
              {o.deliveryKind === 'PICKUP' ? (
                <p>{BRAND.contact.pickupName}</p>
              ) : (
                <>
                  <p>{addr?.line1}{addr?.line2 ? `, ${addr.line2}` : ''}</p>
                  <p>{addr?.postalCode} {addr?.city}</p>
                  {addr?.locker && <p className="mt-1 text-muted">Preferred locker: {addr.locker}</p>}
                </>
              )}
              <p className="mt-2 text-muted">{tField(o.deliveryOptionName ?? {}, 'en')}</p>
              {o.trackingNumber && (
                <p className="mt-3">
                  Parcel <strong>{o.trackingNumber}</strong>
                  {o.trackingUrl && <a href={o.trackingUrl} target="_blank" rel="noreferrer" className="ml-2 underline">track</a>}
                </p>
              )}
            </section>
          </div>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-paper p-5">
            <h2 className="label mb-3 text-muted">Next step</h2>
            <OrderActions
              orderId={o.id} steps={nextSteps(o)} delivery={o.deliveryKind} paidByCard={payment?.provider === 'stripe' && payment.status === 'SUCCEEDED'}
              payInStoreDue={inStore && !o.paidAt ? money(o.totalCents) : null}
            />
          </section>
          <section className="rounded-2xl border border-line bg-paper p-5 text-sm">
            <h2 className="label mb-3 text-muted">Payment</h2>
            {inStore && !o.paidAt && o.status !== 'CANCELLED' && (
              <p className="rounded-xl mb-3 border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-amber-900">
                Pay at the store: take {money(o.totalCents)} when the customer collects.
              </p>
            )}
            {payment ? (
              <dl className="space-y-1">
                <div className="flex justify-between"><dt className="text-muted">Status</dt><dd>{payment.status.toLowerCase().replace('_', ' ')}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">By</dt><dd>{PROVIDER[payment.provider] ?? payment.provider}</dd></div>
                {payment.cardLast4 && <div className="flex justify-between"><dt className="text-muted">Card</dt><dd>{(payment.cardBrand ?? '').toUpperCase()} •••• {payment.cardLast4}</dd></div>}
                <div className="flex justify-between"><dt className="text-muted">Amount</dt><dd>{money(payment.amountCents)}</dd></div>
                {payment.refundedCents > 0 && <div className="flex justify-between"><dt className="text-muted">Refunded</dt><dd>{money(payment.refundedCents)}</dd></div>}
                <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd>{when(payment.paidAt)}</dd></div>
                {payment.providerPaymentId && (
                  <p className="pt-2 text-xs text-muted">
                    Stripe:{' '}
                    <a href={`https://dashboard.stripe.com/payments/${payment.providerPaymentId}`} target="_blank" rel="noreferrer" className="underline">{payment.providerPaymentId}</a>
                  </p>
                )}
              </dl>
            ) : (
              <p className="text-muted">No payment recorded.</p>
            )}
          </section>
          <section className="rounded-2xl border border-line bg-paper p-5 text-sm">
            <h2 className="label mb-3 text-muted">Timeline</h2>
            <dl className="space-y-1">
              <div className="flex justify-between gap-3"><dt className="text-muted">Paid</dt><dd>{when(o.paidAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Sent</dt><dd>{when(o.shippedAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Delivered</dt><dd>{when(o.deliveredAt)}</dd></div>
              {o.cancelledAt && <div className="flex justify-between gap-3"><dt className="text-muted">Cancelled</dt><dd>{when(o.cancelledAt)}</dd></div>}
            </dl>
            <Link href={`/admin/emails/activity?q=${encodeURIComponent(o.email)}`} className="mt-3 inline-block text-xs underline">Emails sent to this customer</Link>
          </section>
        </aside>
      </div>
    </>
  )
}
