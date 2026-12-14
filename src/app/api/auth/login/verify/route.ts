/* POST /api/auth/login/verify { c, sig, code } — sign-in for an account whose
   email staff changed: the code sent to the new address lets the customer in
   and marks the address confirmed. */

import { confirmLoginEmail } from '@/lib/auth/account'
import { errorResponse, json, meta, readJson } from '@/lib/auth/code-http'
import { readCartToken, setSessionCookie } from '@/lib/auth/session'
import { mergeGuestCart } from '@/lib/cart'
import { clientKey, hit } from '@/lib/rate-limit'
import { verifySigned } from '@/lib/signed'
import { mergeGuestViews } from '@/lib/views'

export async function POST(request: Request) {
  const limit = hit(`login-verify:${clientKey(request)}`, 30, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  const code = typeof body?.code === 'string' ? body.code.replace(/\D/g, '') : ''
  if (!verifySigned('login-code', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }
  if (code.length !== 6) return json({ status: 'error', error: 'code_invalid' }, 400)

  try {
    const guestToken = await readCartToken()
    const { user, token, expiresAt } = await confirmLoginEmail(c, code, meta(request))
    await setSessionCookie(token, expiresAt)
    if (guestToken) {
      await mergeGuestCart(guestToken, user.id).catch((err) => console.error('[login/verify] cart merge failed', err))
      await mergeGuestViews(guestToken, user.id).catch((err) => console.error('[login/verify] view merge failed', err))
    }
    return json({ ok: true, status: 'signed_in' })
  } catch (err) {
    return errorResponse(err, 'api/auth/login/verify')
  }
}
