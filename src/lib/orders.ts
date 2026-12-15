/* ============================================================================
 * Orders: from a bag to a paid order, and what happens to it after.
 *
 *   createCheckout   the bag, priced again here, becomes an order waiting for
 *                    payment (PAYMENT_PENDING). The stock it needs is held for
 *                    the length of a Stripe payment page.
 *   startPayment     a Stripe Checkout page for exactly that total. The card
 *                    never touches this server.
 *   markOrderPaid    Stripe says it is paid (webhook, or the return page
 *                    asking Stripe). Once only: the held stock becomes the
 *                    sale, the promo code is counted, the bag is emptied and
 *                    the "we have your order" email is scheduled.
 *   setOrderStatus   staff move it along: preparing → ready to collect /
 *                    sent with BoxNow (tracking number) → delivered, or
 *                    cancelled (refunded through Stripe, stock put back).
 *
 * Every price comes from pricing.ts (priceCart) at the moment of checkout.
 * The browser sends variant ids, quantities, contact details and a choice of
 * delivery — never an amount.
 * ========================================================================== */

import Stripe from 'stripe'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, type Tx } from '@/db'
import {
  cartItems,
  carts,
  deliveryOptions,
  inventory,
  inventoryReservations,
  orderItems,
  orders,
  payments,
  promoCodeUsage,
  promoCodes,
  webhookEvents,
} from '@/db/schema'
import type { Locale } from '@/config/brand'
import { getCartView } from '@/lib/cart'
import { reserveForCart } from '@/lib/inventory'
import { generateOrderNumber } from '@/lib/pricing'
import { getSetting, getSettings } from '@/lib/settings'
import { siteUrl } from '@/lib/email'
import { sign, verifySigned } from '@/lib/signed'
import { tField } from '@/i18n/field'
import { ACCOUNT_PAGE_SIZE, ADMIN_PAGE_SIZE, type Sort } from '@/lib/list-sort'
import { orderBy } from '@/lib/list-sort-sql'

export type OrderRow = typeof orders.$inferSelect
export type OrderStatus = OrderRow['status']

/** How long the bag's stock is held while the customer is on the payment page.
 *  Stripe's shortest session is 30 minutes; a little longer so the hold never
 *  lapses before the session does. */
export const PAYMENT_HOLD_SECONDS = 35 * 60

export class CheckoutError extends Error {
  constructor(
    message: string,
    public code:
      | 'EMPTY'
      | 'UNAVAILABLE'
      | 'DELIVERY_REQUIRED'
      | 'ADDRESS_REQUIRED'
      | 'PROMO_INVALID'
      | 'PAYMENTS_UNAVAILABLE'
      | 'NOT_FOUND'
      | 'BAD_STATUS'
      | 'PAYMENT_METHOD',
    public detail?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'CheckoutError'
  }
}

/* ---------------------------------------------------------------- links -- */

/** The private link to an order: its number plus a signature only this server
 *  can make. Works for guests, so it is what every order email links to. */
export const orderPath = (o: Pick<OrderRow, 'id' | 'orderNumber' | 'locale'>, locale?: string) =>
  `/${locale ?? o.locale}/order/${encodeURIComponent(o.orderNumber)}?t=${sign('order', o.id)}`
export const orderUrl = (o: Pick<OrderRow, 'id' | 'orderNumber' | 'locale'>, locale?: string) => siteUrl(orderPath(o, locale))

export async function orderByNumberAndToken(number: string, token: string | null | undefined) {
  const [o] = await db.select().from(orders).where(eq(orders.orderNumber, number.toUpperCase())).limit(1)
  if (!o || !verifySigned('order', o.id, token)) return null
  return o
}

/* --------------------------------------------------------------- stripe -- */

let stripeClient: Stripe | null = null
export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key || key.includes('...')) return null
  stripeClient ??= new Stripe(key)
  return stripeClient
}

/** Without Stripe keys, development gets a pretend payment page so the whole
 *  flow can be tried on a laptop. Never in a real shop: only in development,
 *  or on the free-plan demo (DATABASE_MODE=demo), where nothing is real and
 *  everything resets on the next restart. With Stripe keys, never. */
export const testPaymentsAllowed = () =>
  !stripe() && (process.env.NODE_ENV !== 'production' || (process.env.DATABASE_MODE ?? '').trim().toLowerCase() === 'demo')

/* ============================================================= checkout == */

export type CheckoutInput = {
  cartId: string
  userId: string | null
  name: string
  email: string
  phone: string
  deliveryOptionId: string
  address?: { line1: string; line2?: string | null; city: string; postalCode: string; locker?: string | null } | null
  note?: string | null
  locale: Locale
  /** CARD: pay online now. IN_STORE: pay at the store when collecting. */
  paymentMethod?: PaymentMethod
}

export type PaymentMethod = 'CARD' | 'IN_STORE'

export async function createCheckout(input: CheckoutInput): Promise<OrderRow> {
  const method: PaymentMethod = input.paymentMethod === 'IN_STORE' ? 'IN_STORE' : 'CARD'
  const [option] = await db
    .select()
    .from(deliveryOptions)
    .where(and(eq(deliveryOptions.id, input.deliveryOptionId), eq(deliveryOptions.isActive, true)))
    .limit(1)
  if (!option) throw new CheckoutError('Choose how you want to receive your order.', 'DELIVERY_REQUIRED')
  if (option.kind === 'SHIPPING' && !input.address) {
    throw new CheckoutError('Add the delivery address.', 'ADDRESS_REQUIRED')
  }
  /* Paying at the store is only for collecting there, and only while the
     shop offers it. Checked here, whatever the browser sent. */
  if (method === 'IN_STORE') {
    if (option.kind !== 'PICKUP') {
      throw new CheckoutError('Paying at the store is only possible when you collect from the store.', 'PAYMENT_METHOD')
    }
    if (!(await getSetting('pay_in_store_enabled'))) {
      throw new CheckoutError('Paying at the store is not available right now. Please pay by card.', 'PAYMENT_METHOD')
    }
  }

  const first = await getCartView(input.cartId, { email: input.email, userId: input.userId, locale: input.locale })
  if (first.isEmpty) throw new CheckoutError('Your bag is empty.', 'EMPTY')

  /* Hold every line again for the length of the payment page. This is the
     real availability check: it re-reads the shelf under a row lock, and a
     product hidden or marked sold out since it was added fails here. */
  const short: { variantId: string; available: number }[] = []
  for (const line of first.lines) {
    const r = await reserveForCart(input.cartId, { variantId: line.variantId, quantity: line.quantity }, { ttlSeconds: PAYMENT_HOLD_SECONDS })
    if (!r.ok) short.push({ variantId: line.variantId, available: r.available })
  }
  if (short.length) {
    throw new CheckoutError('Some pieces in your bag are no longer available. Check your bag and try again.', 'UNAVAILABLE', { lines: short })
  }

  const view = await getCartView(input.cartId, {
    deliveryOptionId: option.id,
    email: input.email,
    userId: input.userId,
    locale: input.locale,
  })
  if (view.promoCodeError) throw new CheckoutError(view.promoCodeError.message, 'PROMO_INVALID')
  const t = view.totals

  const { order_number_prefix: prefix, estimated_delivery_min_days: lo, estimated_delivery_max_days: hi } =
    await getSettings(['order_number_prefix', 'estimated_delivery_min_days', 'estimated_delivery_max_days'])
  const day = 86_400_000
  const now = Date.now()

  return db.transaction(async (tx) => {
    /* A second press of "Pay" (or a second tab) replaces the first attempt
       rather than leaving two unpaid orders for one bag. */
    await tx
      .update(orders)
      .set({ status: 'CANCELLED', cancelledAt: new Date(), adminNote: 'Replaced by a newer checkout of the same bag.', updatedAt: new Date() })
      .where(and(eq(orders.cartId, input.cartId), eq(orders.status, 'PAYMENT_PENDING')))

    let orderNumber = generateOrderNumber(prefix)
    for (let i = 0; i < 5; i++) {
      const [taken] = await tx.select({ id: orders.id }).from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1)
      if (!taken) break
      orderNumber = generateOrderNumber(prefix)
    }

    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber,
        userId: input.userId,
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        customerName: input.name.trim(),
        status: 'PAYMENT_PENDING',
        paymentMethod: method,
        deliveryKind: option.kind,
        deliveryOptionId: option.id,
        deliveryOptionName: option.name,
        shippingAddress:
          option.kind === 'SHIPPING' && input.address
            ? {
                recipientName: input.name.trim(),
                phone: input.phone.trim(),
                line1: input.address.line1.trim(),
                line2: input.address.line2?.trim() || null,
                city: input.address.city.trim(),
                postalCode: input.address.postalCode.trim(),
                country: 'CY',
                locker: input.address.locker?.trim() || null,
              }
            : null,
        subtotalCents: t.subtotalCents,
        promotionDiscountCents: t.promotionDiscountCents,
        promoCodeDiscountCents: t.promoCodeDiscountCents,
        deliveryCents: t.deliveryCents,
        totalCents: t.totalCents,
        vatCents: t.vatCents,
        currency: t.currency,
        promoCodeId: t.promoCode?.id ?? null,
        promoCodeSnapshot: t.promoCode ? { code: t.promoCode.code, discountCents: t.promoCode.discountCents } : null,
        customerNote: input.note?.trim() || null,
        locale: input.locale,
        cartId: input.cartId,
        estimatedDeliveryFrom: option.kind === 'SHIPPING' ? new Date(now + (option.minDays ?? lo) * day) : null,
        estimatedDeliveryTo: option.kind === 'SHIPPING' ? new Date(now + (option.maxDays ?? hi) * day) : null,
      })
      .returning()

    await tx.insert(orderItems).values(
      view.lines.map((l) => {
        const priced = t.lines.find((p) => p.variantId === l.variantId)
        return {
          orderId: order.id,
          variantId: l.variantId,
          productId: l.productId,
          productName: tField(l.productName, 'en'),
          sku: l.sku,
          size: l.size,
          colorName: l.colorName ? tField(l.colorName, 'en') : null,
          imageUrl: l.imageUrl,
          quantity: l.quantity,
          unitPriceCents: l.listCents,
          unitDiscountCents: l.unitDiscountCents,
          lineTotalCents: l.lineFinalCents,
          appliedPromotionId: priced?.promotionId ?? null,
          appliedPromotionSnapshot: priced?.promotionSnapshot ?? null,
        }
      }),
    )

    await tx.insert(payments).values({
      orderId: order.id,
      provider: method === 'IN_STORE' ? 'in_store' : stripe() ? 'stripe' : 'test',
      amountCents: order.totalCents,
      currency: order.currency,
    })
    return order
  })
}

/** Where to send the customer to pay: Stripe Checkout, or in development
 *  without keys, the pretend payment page. */
export async function startPayment(order: OrderRow): Promise<string> {
  const s = stripe()
  if (!s) {
    if (testPaymentsAllowed()) return `/${order.locale}/checkout/test-payment?o=${order.id}&s=${sign('test-pay', order.id)}`
    throw new CheckoutError('Card payments are not available right now. Please try again later.', 'PAYMENTS_UNAVAILABLE')
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
  const session = await s.checkout.sessions.create({
    mode: 'payment',
    customer_email: order.email,
    client_reference_id: order.id,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
    payment_intent_data: { metadata: { orderId: order.id, orderNumber: order.orderNumber } },
    locale: order.locale === 'el' ? 'el' : order.locale === 'ru' ? 'ru' : 'en',
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    /* One line for the whole order: the total is the one this server
       computed (discounts, promo code and delivery included), so what the
       customer is charged cannot differ from what they were shown. */
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: order.currency.toLowerCase(),
          unit_amount: order.totalCents,
          product_data: {
            name: `Order ${order.orderNumber}`,
            description: items.map((i) => `${i.quantity} × ${i.productName}${i.size ? ` (${i.size})` : ''}`).join(', ').slice(0, 500),
          },
        },
      },
    ],
    success_url: `${siteUrl(orderPath(order))}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: siteUrl(`/${order.locale}/checkout?cancelled=${encodeURIComponent(order.orderNumber)}`),
  })
  await db.update(payments).set({ providerSessionId: session.id, updatedAt: new Date() }).where(eq(payments.orderId, order.id))
  if (!session.url) throw new CheckoutError('Card payments are not available right now. Please try again later.', 'PAYMENTS_UNAVAILABLE')
  return session.url
}

/* ============================================================== payment == */

/** Lock the stock rows of these variants in a fixed order, so two payments
 *  for the same last item cannot interleave. */
async function lockStock(tx: Tx, variantIds: string[]) {
  const ordered = [...new Set(variantIds)].sort()
  if (!ordered.length) return
  await tx.execute(sql`select variant_id from inventory where variant_id in (${sql.join(ordered.map((v) => sql`${v}::uuid`), sql`, `)}) order by variant_id for update`)
}

/**
 * Turn the order's held stock into the sale. Normally the bag's holds cover
 * every line exactly. If a hold lapsed (a very slow payment), the stock is
 * taken from the shelf if it is still there; what is not is written on the
 * order for staff — the customer has paid, so it is never silently dropped.
 */
async function takeStock(tx: Tx, order: OrderRow): Promise<string[]> {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id))
  const variantIds = items.map((i) => i.variantId).filter((v): v is string => !!v)
  await lockStock(tx, variantIds)
  const shortages: string[] = []
  const now = new Date()
  for (const item of items) {
    if (!item.variantId) continue
    let needed = item.quantity
    if (order.cartId) {
      const [hold] = await tx
        .select()
        .from(inventoryReservations)
        .where(
          and(
            eq(inventoryReservations.cartId, order.cartId),
            eq(inventoryReservations.variantId, item.variantId),
            eq(inventoryReservations.status, 'ACTIVE'),
          ),
        )
        .limit(1)
      if (hold) {
        const use = Math.min(hold.quantity, needed)
        if (use === hold.quantity) {
          await tx.update(inventoryReservations).set({ status: 'CONSUMED', consumedAt: now, orderId: order.id }).where(eq(inventoryReservations.id, hold.id))
        } else {
          await tx.update(inventoryReservations).set({ quantity: hold.quantity - use }).where(eq(inventoryReservations.id, hold.id))
        }
        await tx
          .update(inventory)
          .set({ onHand: sql`${inventory.onHand} - ${use}`, reserved: sql`${inventory.reserved} - ${use}`, updatedAt: now })
          .where(eq(inventory.variantId, item.variantId))
        needed -= use
      }
    }
    if (needed > 0) {
      const taken = await tx
        .update(inventory)
        .set({ onHand: sql`${inventory.onHand} - ${needed}`, updatedAt: now })
        .where(and(eq(inventory.variantId, item.variantId), sql`${inventory.onHand} - ${inventory.reserved} >= ${needed}`))
        .returning({ v: inventory.variantId })
      if (!taken.length) shortages.push(`${item.sku} × ${needed}`)
    }
  }
  return shortages
}

/**
 * The order is accepted: its held stock becomes the sale, the promo code
 * counts as used, and what was bought leaves the bag. Shared by a card
 * payment (markOrderPaid) and an order to pay at the store (placeInStoreOrder).
 * Returns notes for staff, e.g. a size that ran out in the meantime.
 */
async function acceptOrder(tx: Tx, order: OrderRow): Promise<string[]> {
  const notes: string[] = []
  const shortages = await takeStock(tx, order)
  if (shortages.length) {
    notes.push(
      order.paymentMethod === 'IN_STORE'
        ? `Not enough stock for: ${shortages.join(', ')}. Contact the customer before they come to collect.`
        : `Not enough stock after payment: ${shortages.join(', ')}. Contact the customer and refund or replace.`,
    )
  }

  if (order.promoCodeId) {
    const inserted = await tx
      .insert(promoCodeUsage)
      .values({ promoCodeId: order.promoCodeId, orderId: order.id, userId: order.userId, email: order.email, discountCents: order.promoCodeDiscountCents })
      .onConflictDoNothing()
      .returning({ id: promoCodeUsage.id })
    if (inserted.length) await tx.update(promoCodes).set({ timesUsed: sql`${promoCodes.timesUsed} + 1` }).where(eq(promoCodes.id, order.promoCodeId))
  }

  /* The bag is done with: what was ordered leaves it. */
  if (order.cartId) {
    const items = await tx.select({ variantId: orderItems.variantId }).from(orderItems).where(eq(orderItems.orderId, order.id))
    const ids = items.map((i) => i.variantId).filter((v): v is string => !!v)
    if (ids.length) await tx.delete(cartItems).where(and(eq(cartItems.cartId, order.cartId), inArray(cartItems.variantId, ids)))
    await tx.update(carts).set({ appliedPromoCodeId: null, updatedAt: new Date() }).where(eq(carts.id, order.cartId))
  }
  return notes
}

/**
 * An order to pay at the store: accepted straight away, unpaid. The pieces
 * are set aside for the customer (taken off the shelf), the order goes to
 * staff as "Preparing", and the customer gets "Order received, pay when you
 * collect". Payment is recorded when staff mark it collected.
 */
export async function placeInStoreOrder(orderId: string): Promise<OrderRow> {
  const placed = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update')
    if (!order) throw new CheckoutError('Order not found.', 'NOT_FOUND')
    if (order.paymentMethod !== 'IN_STORE' || order.status !== 'PAYMENT_PENDING') return order
    const notes = await acceptOrder(tx, order)
    const [updated] = await tx
      .update(orders)
      .set({
        status: 'PROCESSING',
        updatedAt: new Date(),
        adminNote: notes.length ? [order.adminNote, ...notes].filter(Boolean).join('\n') : order.adminNote,
      })
      .where(eq(orders.id, order.id))
      .returning()
    return updated
  })
  try {
    const { orderCreated } = await import('@/lib/automations')
    await orderCreated(orderId)
  } catch (err) {
    console.error('[orders] order email scheduling failed', err)
  }
  return placed
}

export type PaidInfo = {
  provider: 'stripe' | 'test'
  sessionId?: string | null
  paymentIntentId?: string | null
  amountCents: number
  cardBrand?: string | null
  cardLast4?: string | null
}

/**
 * The payment went through. Safe to call any number of times, from the
 * webhook and from the return page at once: the order row is locked and only
 * a PAYMENT_PENDING order moves.
 */
export async function markOrderPaid(orderId: string, info: PaidInfo): Promise<{ changed: boolean; order: OrderRow | null }> {
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update')
    if (!order) return { changed: false, order: null }
    if (order.status !== 'PAYMENT_PENDING' && order.status !== 'CANCELLED') return { changed: false, order }
    /* Paid at the store: recorded by staff (setOrderStatus), never here. */
    if (order.paymentMethod === 'IN_STORE') return { changed: false, order }
    if (order.status === 'CANCELLED' && order.paidAt) return { changed: false, order }

    const notes: string[] = []
    if (order.status === 'CANCELLED') notes.push('Paid after the checkout had been replaced or had expired. Check this order.')
    if (info.amountCents !== order.totalCents) {
      notes.push(`Amount paid (${info.amountCents}) differs from the order total (${order.totalCents}).`)
    }
    notes.push(...(await acceptOrder(tx, order)))

    const now = new Date()
    const [updated] = await tx
      .update(orders)
      .set({
        status: 'PAID',
        paidAt: now,
        cancelledAt: null,
        updatedAt: now,
        adminNote: notes.length ? [order.adminNote, ...notes].filter(Boolean).join('\n') : order.adminNote,
      })
      .where(eq(orders.id, order.id))
      .returning()

    await tx
      .update(payments)
      .set({
        status: 'SUCCEEDED',
        provider: info.provider,
        providerSessionId: info.sessionId ?? sql`${payments.providerSessionId}`,
        providerPaymentId: info.paymentIntentId ?? null,
        amountCents: info.amountCents,
        cardBrand: info.cardBrand ?? null,
        cardLast4: info.cardLast4 ?? null,
        paidAt: now,
        updatedAt: now,
      })
      .where(eq(payments.orderId, order.id))

    return { changed: true, order: updated }
  })

  if (result.changed) {
    /* After the commit: a failing email never undoes a payment. */
    try {
      const { orderCreated } = await import('@/lib/automations')
      await orderCreated(orderId)
    } catch (err) {
      console.error('[orders] order email scheduling failed', err)
    }
  }
  return result
}

/** The return page asks Stripe directly, so the order shows as paid even if
 *  the webhook is slow (or, on a laptop, not set up). */
export async function syncStripeSession(sessionId: string): Promise<OrderRow | null> {
  const s = stripe()
  if (!s || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null
  const session = await s.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] })
  return handleCheckoutSession(session)
}

export async function handleCheckoutSession(session: Stripe.Checkout.Session): Promise<OrderRow | null> {
  const orderId = session.metadata?.orderId ?? session.client_reference_id
  if (!orderId) return null
  if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
    const pi = typeof session.payment_intent === 'object' ? session.payment_intent : null
    const charge = pi && typeof pi.latest_charge === 'object' ? pi.latest_charge : null
    const card = charge?.payment_method_details?.card
    const { order } = await markOrderPaid(orderId, {
      provider: 'stripe',
      sessionId: session.id,
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : (pi?.id ?? null),
      amountCents: session.amount_total ?? 0,
      cardBrand: card?.brand ?? null,
      cardLast4: card?.last4 ?? null,
    })
    return order
  }
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  return order ?? null
}

/** The payment page expired unpaid: the order is closed; the bag keeps its
 *  pieces (their hold lapses on its own). */
export async function expireCheckout(orderId: string) {
  const now = new Date()
  await db
    .update(orders)
    .set({ status: 'CANCELLED', cancelledAt: now, updatedAt: now, adminNote: 'Payment page expired without payment.' })
    .where(and(eq(orders.id, orderId), eq(orders.status, 'PAYMENT_PENDING')))
  await db.update(payments).set({ status: 'CANCELLED', updatedAt: now }).where(and(eq(payments.orderId, orderId), eq(payments.status, 'PENDING')))
}

/** Stripe webhooks: each event handled once (webhook_events), whatever the
 *  number of redeliveries. */
export async function handleStripeEvent(event: Stripe.Event) {
  const [fresh] = await db
    .insert(webhookEvents)
    .values({ id: event.id, provider: 'stripe', type: event.type, payload: { object: (event.data.object as { id?: string }).id ?? null } })
    .onConflictDoNothing()
    .returning({ id: webhookEvents.id })
  if (!fresh) return { duplicate: true }

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const s = stripe()
      const session = s
        ? await s.checkout.sessions.retrieve(event.data.object.id, { expand: ['payment_intent.latest_charge'] })
        : event.data.object
      await handleCheckoutSession(session)
      break
    }
    case 'checkout.session.expired': {
      const orderId = event.data.object.metadata?.orderId ?? event.data.object.client_reference_id
      if (orderId) await expireCheckout(orderId)
      break
    }
    case 'charge.refunded': {
      const pi = event.data.object.payment_intent
      const id = typeof pi === 'string' ? pi : pi?.id
      if (id) {
        await db
          .update(payments)
          .set({
            refundedCents: event.data.object.amount_refunded,
            status: event.data.object.refunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
            updatedAt: new Date(),
          })
          .where(eq(payments.providerPaymentId, id))
      }
      break
    }
  }
  return { duplicate: false }
}

/* ============================================================== reading == */

export async function orderWithItems(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!order) return null
  const [items, [payment]] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
    db.select().from(payments).where(eq(payments.orderId, orderId)).orderBy(desc(payments.createdAt)).limit(1),
  ])
  return { order, items, payment: payment ?? null }
}

/** Guest tracking: the order number and the email (or phone) it was placed with. */
export async function findOrderForTracking(number: string, contact: string) {
  const num = number.trim().toUpperCase()
  const c = contact.trim().toLowerCase()
  if (!num || !c) return null
  const digits = c.replace(/\D/g, '')
  const [o] = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderNumber, num),
        sql`${orders.status} <> 'PAYMENT_PENDING'`,
        c.includes('@')
          ? sql`lower(${orders.email}) = ${c}`
          : digits.length >= 8
            ? sql`regexp_replace(${orders.phone}, '\\D', '', 'g') like ${`%${digits.slice(-8)}`}`
            : sql`false`,
      ),
    )
    .limit(1)
  return o ?? null
}

export const ACCOUNT_ORDER_SORTS = ['number', 'date', 'total', 'status'] as const
export type AccountOrderSort = Sort<(typeof ACCOUNT_ORDER_SORTS)[number]>

/** My account: the customer's orders, 15 a page, newest first unless they
 *  click a column. Unpaid attempts are not orders. */
export async function ordersForUser(
  userId: string,
  opts: { page?: number; sort?: AccountOrderSort } = {},
) {
  const page = Math.max(1, Math.floor(opts.page ?? 1))
  const sort = opts.sort ?? { key: 'date', dir: 'desc' }
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      totalCents: orders.totalCents,
      currency: orders.currency,
      createdAt: orders.createdAt,
      locale: orders.locale,
      total: sql<number>`count(*) over ()`.mapWith(Number),
    })
    .from(orders)
    .where(and(eq(orders.userId, userId), sql`${orders.status} not in ('PAYMENT_PENDING', 'PENDING')`))
    .orderBy(
      orderBy(
        {
          number: sql`${orders.orderNumber}`,
          date: sql`${orders.createdAt}`,
          total: sql`${orders.totalCents}`,
          status: sql`${orders.status}::text`,
        },
        sort,
        sql`${orders.createdAt} desc, ${orders.id}`,
      ),
    )
    .limit(ACCOUNT_PAGE_SIZE)
    .offset((page - 1) * ACCOUNT_PAGE_SIZE)
  const total = rows[0]?.total ?? 0
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / ACCOUNT_PAGE_SIZE)) }
}

/** After a code-confirmed registration: earlier guest orders placed with the
 *  same email now belong to the account. */
export async function linkGuestOrders(userId: string, email: string) {
  const rows = await db
    .update(orders)
    .set({ userId, updatedAt: new Date() })
    .where(and(sql`${orders.userId} is null`, sql`lower(${orders.email}) = ${email.toLowerCase()}`))
    .returning({ id: orders.id })
  return rows.length
}

/* ============================================================ staff side == */

export const STAFF_STEPS: Record<string, OrderStatus[]> = {
  PAID: ['PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['READY_FOR_PICKUP', 'SHIPPED', 'CANCELLED'],
  READY_FOR_PICKUP: ['DELIVERED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
}

export function nextSteps(o: Pick<OrderRow, 'status' | 'deliveryKind'>): OrderStatus[] {
  return (STAFF_STEPS[o.status] ?? []).filter((s) =>
    o.deliveryKind === 'PICKUP' ? s !== 'SHIPPED' : s !== 'READY_FOR_PICKUP',
  )
}

export function trackingUrlFor(number: string, template: string) {
  if (!number) return null
  if (template.includes('{number}')) return template.replace('{number}', encodeURIComponent(number))
  return template || null
}

/**
 * Staff move an order on. Each step emails the customer (lib/automations),
 * once. Cancelling a paid order refunds it in full through Stripe and puts
 * the pieces back on the shelf.
 */
export async function setOrderStatus(
  orderId: string,
  next: OrderStatus,
  opts: { trackingNumber?: string | null; note?: string | null; paidWith?: 'CASH' | 'CARD' | null } = {},
): Promise<OrderRow> {
  const { tracking_url_template: template } = await getSettings(['tracking_url_template'])
  const [current] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!current) throw new CheckoutError('Order not found.', 'NOT_FOUND')
  if (!nextSteps(current).includes(next)) {
    throw new CheckoutError(`An order that is ${current.status.toLowerCase().replace(/_/g, ' ')} cannot move to ${next.toLowerCase().replace(/_/g, ' ')}.`, 'BAD_STATUS')
  }
  const tracking = opts.trackingNumber?.trim() || null
  if (next === 'SHIPPED' && !tracking) throw new CheckoutError('Enter the BoxNow parcel number first.', 'BAD_STATUS')
  /* An order paid at the store is handed over only once it is paid. */
  const collectingUnpaid = current.paymentMethod === 'IN_STORE' && !current.paidAt && next === 'DELIVERED'
  if (collectingUnpaid && !opts.paidWith) {
    throw new CheckoutError('Choose how the customer paid: cash or card.', 'BAD_STATUS')
  }

  let refundNote: string | null = null
  if (next === 'CANCELLED') {
    const [payment] = await db.select().from(payments).where(eq(payments.orderId, orderId)).limit(1)
    if (payment?.status === 'SUCCEEDED' && payment.providerPaymentId && payment.provider === 'stripe') {
      const s = stripe()
      if (!s) throw new CheckoutError('Stripe is not configured, so this payment cannot be refunded from here.', 'PAYMENTS_UNAVAILABLE')
      await s.refunds.create({ payment_intent: payment.providerPaymentId, metadata: { orderId } })
      await db.update(payments).set({ status: 'REFUNDED', refundedCents: payment.amountCents, updatedAt: new Date() }).where(eq(payments.id, payment.id))
      refundNote = 'Refunded in full through Stripe.'
    } else if (payment?.status === 'SUCCEEDED') {
      await db.update(payments).set({ status: 'REFUNDED', refundedCents: payment.amountCents, updatedAt: new Date() }).where(eq(payments.id, payment.id))
      refundNote = payment.provider.startsWith('in_store') ? 'Paid at the store: give the money back at the store.' : 'Test payment marked refunded.'
    } else if (payment?.status === 'PENDING') {
      /* Never paid (to pay at the store): nothing to refund. */
      await db.update(payments).set({ status: 'CANCELLED', updatedAt: new Date() }).where(eq(payments.id, payment.id))
    }
  }

  const now = new Date()
  const updated = await db.transaction(async (tx) => {
    if (next === 'CANCELLED') {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId))
      await lockStock(tx, items.map((i) => i.variantId).filter((v): v is string => !!v))
      for (const i of items) {
        if (i.variantId) await tx.update(inventory).set({ onHand: sql`${inventory.onHand} + ${i.quantity}`, updatedAt: now }).where(eq(inventory.variantId, i.variantId))
      }
    }
    const [row] = await tx
      .update(orders)
      .set({
        status: next,
        updatedAt: now,
        ...(next === 'SHIPPED' ? { shippedAt: now, trackingNumber: tracking, trackingUrl: trackingUrlFor(tracking ?? '', template) } : {}),
        ...(next === 'DELIVERED' ? { deliveredAt: now } : {}),
        ...(collectingUnpaid ? { paidAt: now } : {}),
        ...(next === 'CANCELLED' ? { cancelledAt: now } : {}),
        adminNote: [current.adminNote, refundNote, opts.note?.trim()].filter(Boolean).join('\n') || null,
      })
      .where(and(eq(orders.id, orderId), eq(orders.status, current.status)))
      .returning()
    if (!row) throw new CheckoutError('Someone else changed this order a moment ago. Reload and try again.', 'BAD_STATUS')
    if (collectingUnpaid) {
      await tx
        .update(payments)
        .set({ status: 'SUCCEEDED', provider: opts.paidWith === 'CASH' ? 'in_store_cash' : 'in_store_card', amountCents: row.totalCents, paidAt: now, updatedAt: now })
        .where(eq(payments.orderId, orderId))
    }
    return row
  })

  try {
    const { orderStatusChanged } = await import('@/lib/automations')
    await orderStatusChanged(orderId, next, { trackingNumber: updated.trackingNumber ?? undefined, trackingUrl: updated.trackingUrl ?? undefined })
  } catch (err) {
    console.error('[orders] status email scheduling failed', err)
  }
  return updated
}

/** Admin list: newest first, filtered by status and a search over number,
 *  name, email and phone. */
export const ADMIN_ORDER_SORTS = ['number', 'customer', 'delivery', 'total', 'status', 'placed'] as const
export type AdminOrderSort = Sort<(typeof ADMIN_ORDER_SORTS)[number]>

export async function listOrders(opts: { status?: string; q?: string; page?: number; sort?: AdminOrderSort }) {
  const sort = opts.sort ?? { key: 'placed', dir: 'desc' }
  const page = Math.max(1, Math.floor(opts.page ?? 1))
  const q = opts.q?.trim().toLowerCase().slice(0, 120)
  const pat = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  const where = and(
    !opts.status || opts.status === 'ALL'
      ? sql`${orders.status} not in ('PAYMENT_PENDING', 'PENDING')`
      : opts.status === 'OPEN'
      ? sql`${orders.status} in ('PAID', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED')`
      : sql`${orders.status} = ${opts.status}`,
    pat
      ? sql`(lower(${orders.orderNumber}) like ${pat} or lower(${orders.customerName}) like ${pat} or lower(${orders.email}) like ${pat} or ${orders.phone} like ${pat})`
      : undefined,
  )
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      email: orders.email,
      status: orders.status,
      deliveryKind: orders.deliveryKind,
      paymentMethod: orders.paymentMethod,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      adminNote: orders.adminNote,
      total: sql<number>`count(*) over ()`.mapWith(Number),
    })
    .from(orders)
    .where(where)
    .orderBy(
      orderBy(
        {
          number: sql`${orders.orderNumber}`,
          customer: sql`lower(${orders.customerName})`,
          delivery: sql`${orders.deliveryKind}::text`,
          total: sql`${orders.totalCents}`,
          status: sql`${orders.status}::text`,
          placed: sql`coalesce(${orders.paidAt}, ${orders.createdAt})`,
        },
        sort,
        sql`${orders.createdAt} desc, ${orders.id}`,
      ),
    )
    .limit(ADMIN_PAGE_SIZE)
    .offset((page - 1) * ADMIN_PAGE_SIZE)
  const total = rows[0]?.total ?? 0
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) }
}

export async function orderCounts() {
  const res = await db.execute<{ status: string; n: number }>(
    sql`select status::text as status, count(*)::int as n from orders where status not in ('PAYMENT_PENDING', 'PENDING') group by status`,
  )
  return Object.fromEntries(res.rows.map((r) => [r.status, Number(r.n)])) as Record<string, number>
}
