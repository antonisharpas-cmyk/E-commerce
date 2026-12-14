/* ============================================================================
 * POST /api/stripe/webhook — Stripe tells us about payments.
 *
 * Every request is checked against STRIPE_WEBHOOK_SECRET: an unsigned or
 * forged call is refused before anything is read. Events used:
 *   checkout.session.completed / async_payment_succeeded → the order is paid
 *   checkout.session.expired                             → the attempt closes
 *   charge.refunded                                      → the payment shows refunded
 * In the Stripe dashboard: Developers → Webhooks → endpoint
 * https://<your domain>/api/stripe/webhook with those events.
 * ========================================================================== */

import { handleStripeEvent, stripe } from '@/lib/orders'

export async function POST(request: Request) {
  const s = stripe()
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!s || !secret || secret.includes('...')) return new Response('not configured', { status: 404 })
  const signature = request.headers.get('stripe-signature')
  if (!signature) return new Response('missing signature', { status: 400 })
  const body = await request.text()
  let event
  try {
    event = await s.webhooks.constructEventAsync(body, signature, secret)
  } catch {
    return new Response('invalid signature', { status: 400 })
  }
  try {
    const r = await handleStripeEvent(event)
    return Response.json({ received: true, duplicate: r.duplicate })
  } catch (err) {
    console.error('[stripe] webhook handling failed', event.type, err)
    /* 500 makes Stripe retry later. */
    return new Response('failed', { status: 500 })
  }
}
