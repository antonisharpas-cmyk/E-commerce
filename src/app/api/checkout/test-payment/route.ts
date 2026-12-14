/* POST /api/checkout/test-payment — development only, without Stripe keys:
   "pays" an order so the whole flow (stock, emails, order page) can be tried.
   Refuses in production and whenever Stripe is configured. */

import { z } from 'zod'
import { db } from '@/db'
import { orders } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { markOrderPaid, orderPath, testPaymentsAllowed } from '@/lib/orders'
import { verifySigned } from '@/lib/signed'
import { json } from '@/lib/checkout-http'

export async function POST(request: Request) {
  if (!testPaymentsAllowed()) return json({ ok: false, error: 'NOT_FOUND' }, 404)
  const b = z.object({ o: z.string().uuid(), s: z.string().max(64), outcome: z.enum(['pay', 'cancel']).default('pay') }).safeParse(await request.json().catch(() => null))
  if (!b.success || !verifySigned('test-pay', b.data.o, b.data.s)) return json({ ok: false, error: 'NOT_FOUND' }, 404)
  const [order] = await db.select().from(orders).where(eq(orders.id, b.data.o)).limit(1)
  if (!order) return json({ ok: false, error: 'NOT_FOUND' }, 404)
  if (b.data.outcome === 'cancel') return json({ ok: true, url: `/${order.locale}/checkout?cancelled=${order.orderNumber}` })
  await markOrderPaid(order.id, { provider: 'test', amountCents: order.totalCents, cardBrand: 'test', cardLast4: '4242' })
  return json({ ok: true, url: orderPath(order) })
}
