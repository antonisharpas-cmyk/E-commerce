/* POST /api/orders/track — a guest finds their order with the order number
   and the email (or mobile) they used. The same answer for "no such order"
   and "wrong email", and a rate limit, so it cannot be used to fish. */

import { z } from 'zod'
import { findOrderForTracking, orderPath } from '@/lib/orders'
import { json } from '@/lib/checkout-http'
import { clientKey, hit } from '@/lib/rate-limit'

export async function POST(request: Request) {
  const limit = hit(`track:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ ok: false, error: 'RATE_LIMITED' }, 429)
  const b = z
    .object({ number: z.string().trim().min(3).max(30), contact: z.string().trim().min(3).max(160), locale: z.enum(['en', 'el', 'ru']).default('en') })
    .safeParse(await request.json().catch(() => null))
  if (!b.success) return json({ ok: false, error: 'INVALID_INPUT' }, 422)
  const order = await findOrderForTracking(b.data.number, b.data.contact)
  if (!order) return json({ ok: false, error: 'ORDER_NOT_FOUND' }, 404)
  return json({ ok: true, url: orderPath(order, b.data.locale) })
}
