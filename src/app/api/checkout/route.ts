/* ============================================================================
 * POST /api/checkout: the bag becomes an order.
 *
 *   paymentMethod 'card'      the customer is sent to pay: { ok, url } is
 *                             Stripe's payment page (or, in development
 *                             without Stripe keys, the test payment page).
 *   paymentMethod 'in_store'  collection orders only: the order is accepted
 *                             unpaid, the pieces are set aside, and { url }
 *                             is the order's own page (status and tracking).
 *
 * The body carries who, how to deliver and where — never a price. Totals are
 * computed again on the server from the bag (lib/orders.ts createCheckout).
 * ========================================================================== */

import { z } from 'zod'
import { CheckoutError, createCheckout, orderPath, placeInStoreOrder, startPayment } from '@/lib/orders'
import { currentCart, json } from '@/lib/checkout-http'
import { emailSchema, phoneSchema } from '@/lib/validation'
import { clientKey, hit } from '@/lib/rate-limit'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(160),
  email: emailSchema,
  phone: phoneSchema,
  deliveryOptionId: z.string().uuid('Choose how you want to receive your order.'),
  address: z
    .object({
      line1: z.string().trim().min(3, 'Enter the street and number.').max(200),
      line2: z.string().trim().max(200).optional().nullable(),
      city: z.string().trim().min(2, 'Enter the town or city.').max(100),
      postalCode: z.string().trim().regex(/^\d{4}$/, 'A Cyprus postcode has 4 digits.'),
      locker: z.string().trim().max(120).optional().nullable(),
    })
    .optional()
    .nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  acceptTerms: z.literal(true, { message: 'Please accept the terms to continue.' }),
  paymentMethod: z.enum(['card', 'in_store']).default('card'),
  locale: z.enum(['en', 'el', 'ru']).default('en'),
  website: z.string().max(200).optional(),
})

export async function POST(request: Request) {
  const limit = hit(`checkout:${clientKey(request)}`, 15, 10 * 60)
  if (!limit.ok) return json({ ok: false, error: 'RATE_LIMITED', message: 'Too many attempts. Please wait a few minutes.' }, 429)

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return json({ ok: false, error: 'INVALID_INPUT', fields: z.treeifyError(parsed.error), message: parsed.error.issues[0]?.message }, 422)
  }
  if (parsed.data.website) return json({ ok: false, error: 'INVALID_INPUT' }, 422)

  const { user, cartId } = await currentCart()
  if (!cartId) return json({ ok: false, error: 'EMPTY', message: 'Your bag is empty.' }, 409)

  try {
    const order = await createCheckout({
      cartId,
      userId: user?.id ?? null,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      deliveryOptionId: parsed.data.deliveryOptionId,
      address: parsed.data.address ?? null,
      note: parsed.data.note ?? null,
      locale: parsed.data.locale,
      paymentMethod: parsed.data.paymentMethod === 'in_store' ? 'IN_STORE' : 'CARD',
    })
    if (order.paymentMethod === 'IN_STORE') {
      const placed = await placeInStoreOrder(order.id)
      return json({ ok: true, url: orderPath(placed), orderNumber: placed.orderNumber })
    }
    const url = await startPayment(order)
    return json({ ok: true, url, orderNumber: order.orderNumber })
  } catch (err) {
    if (err instanceof CheckoutError) {
      return json({ ok: false, error: err.code, message: err.message, ...err.detail }, err.code === 'PAYMENTS_UNAVAILABLE' ? 503 : err.code === 'PAYMENT_METHOD' ? 422 : 409)
    }
    console.error('[api/checkout] failed', err)
    return json({ ok: false, error: 'FAILED', message: 'Something went wrong. Your card has not been charged. Please try again.' }, 500)
  }
}
