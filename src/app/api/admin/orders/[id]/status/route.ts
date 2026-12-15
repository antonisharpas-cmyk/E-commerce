/* POST /api/admin/orders/:id/status — staff move an order on (preparing,
   ready to collect, sent with BoxNow, delivered) or cancel it (refunded in
   full through Stripe, pieces back on the shelf). Each step emails the customer. */

import { z } from 'zod'
import { requireAdminApi } from '@/lib/admin'
import { audit } from '@/lib/audit'
import { CheckoutError, setOrderStatus } from '@/lib/orders'

const schema = z.object({
  status: z.enum(['PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
  trackingNumber: z.string().trim().max(80).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  /* Pay at the store: how the customer paid when collecting. */
  paidWith: z.enum(['CASH', 'CARD']).optional().nullable(),
})

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminApi()
  if ('response' in guard) return guard.response
  const { id } = await context.params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ ok: false, message: 'That was not valid.' }, { status: 422 })
  try {
    const order = await setOrderStatus(id, parsed.data.status, parsed.data)
    await audit({ actor: guard.user, action: `order.${parsed.data.status.toLowerCase()}`, entity: 'order', entityId: id, diff: { trackingNumber: parsed.data.trackingNumber ?? null, paidWith: parsed.data.paidWith ?? null } })
    return Response.json({ ok: true, status: order.status })
  } catch (err) {
    if (err instanceof CheckoutError) return Response.json({ ok: false, error: err.code, message: err.message }, { status: err.code === 'NOT_FOUND' ? 404 : 409 })
    console.error('[admin/orders] status change failed', err)
    return Response.json({ ok: false, message: 'Could not change the order. If it was a refund, check Stripe.' }, { status: 500 })
  }
}
