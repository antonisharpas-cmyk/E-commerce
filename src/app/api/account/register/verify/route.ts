/* ============================================================================
 * POST /api/account/register/verify { c, sig, code } — sign-up, step 2.
 *
 * The signature proves `c` came from our step 1. A wrong code counts a try
 * (5 at most); an expired one says so. The right code creates the account
 * (registration date = now), turns a ticked marketing box into recorded
 * consent (time + hashed IP), links earlier guest orders with the same
 * email, signs the customer in (httpOnly cookie) and carries over the bag.
 * ========================================================================== */

import { completeRegistrationById } from '@/lib/auth/account'
import { errorResponse, json, meta, readJson } from '@/lib/auth/code-http'
import { readCartToken, setSessionCookie } from '@/lib/auth/session'
import { mergeGuestCart } from '@/lib/cart'
import { clientKey, hit } from '@/lib/rate-limit'
import { verifySigned } from '@/lib/signed'
import { mergeGuestViews } from '@/lib/views'

export async function POST(request: Request) {
  const limit = hit(`register-verify:${clientKey(request)}`, 30, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  const code = typeof body?.code === 'string' ? body.code.replace(/\D/g, '') : ''
  if (!verifySigned('register', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }
  if (code.length !== 6) return json({ status: 'error', error: 'code_invalid' }, 400)

  try {
    const guestToken = await readCartToken()
    const { user, token, expiresAt, linkedOrders } = await completeRegistrationById(c, code, meta(request))
    await setSessionCookie(token, expiresAt)
    if (guestToken) {
      await mergeGuestCart(guestToken, user.id).catch((err) => console.error('[register/verify] cart merge failed', err))
      await mergeGuestViews(guestToken, user.id).catch((err) => console.error('[register/verify] view merge failed', err))
    }
    return json({ status: 'registered', linkedOrders })
  } catch (err) {
    return errorResponse(err, 'api/account/register/verify')
  }
}
