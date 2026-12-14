/* ============================================================================
 * POST /api/account/register/resend { c, sig } — "Send a new code".
 *
 * At most once every 30 s (code_wait). The new code replaces the old one and
 * the 5 tries start again. Returns a new { c, sig } for the next steps.
 * ========================================================================== */

import { codeSent, errorResponse, json, readJson, sendCode } from '@/lib/auth/code-http'
import { resendOtp, type PendingRegistration } from '@/lib/auth/otp'
import { clientKey, hit } from '@/lib/rate-limit'
import { sign, verifySigned } from '@/lib/signed'

export async function POST(request: Request) {
  const limit = hit(`register-resend:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  if (!verifySigned('register', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }

  try {
    const issued = await resendOtp(c, 'REGISTRATION')
    const p = issued.payload as PendingRegistration
    const sent = await sendCode('auth_verification', issued.email, p.locale, issued.code, p.firstName)
    if (!sent) return json({ status: 'error', error: 'email_send_failed' }, 502)
    return codeSent({ c: issued.id, sig: sign('register', issued.id), email: issued.email, code: issued.code })
  } catch (err) {
    return errorResponse(err, 'api/account/register/resend')
  }
}
