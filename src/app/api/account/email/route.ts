/* ============================================================================
 * My Account → change email.
 *
 * POST   { email, password }  the new address is saved as pendingEmail and a
 *                             code goes to it; the current email stays in
 *                             force until the code is entered
 * DELETE                      cancel a waiting change
 *
 * Same rules as sign-up: 15 minutes, 5 tries, a new code every 30 s.
 * ========================================================================== */

import { cancelEmailChange, startEmailChange } from '@/lib/auth/account'
import { codeSent, errorResponse, json, readJson, sendCode } from '@/lib/auth/code-http'
import { getCurrentUser } from '@/lib/auth/session'
import { clientKey, hit } from '@/lib/rate-limit'
import { sign } from '@/lib/signed'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  const limit = hit(`email-change:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')
  const fields: Record<string, string> = {}
  if (!EMAIL_RE.test(email) || email.length > 255) fields.email = 'email_invalid'
  if (!password) fields.password = 'password_required'
  if (Object.keys(fields).length) return json({ status: 'error', error: 'invalid', fields }, 422)

  try {
    const started = await startEmailChange(user.id, email, password)
    if (!(await sendCode('auth_email_change', started.email, started.locale, started.code, started.firstName))) {
      await cancelEmailChange(user.id)
      return json({ status: 'error', error: 'email_send_failed' }, 502)
    }
    return codeSent({ c: started.id, sig: sign('email-change', started.id), email: started.email, code: started.code })
  } catch (err) {
    const res = errorResponse(err, 'api/account/email')
    return res
  }
}

export async function DELETE() {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  await cancelEmailChange(user.id)
  return json({ status: 'cancelled' })
}
