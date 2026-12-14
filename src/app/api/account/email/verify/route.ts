/* POST /api/account/email/verify { c, sig, code } — the code sent to the new
   address. On success the email is replaced and pendingEmail cleared. */

import { confirmEmailChange } from '@/lib/auth/account'
import { errorResponse, json, readJson } from '@/lib/auth/code-http'
import { getCurrentUser } from '@/lib/auth/session'
import { clientKey, hit } from '@/lib/rate-limit'
import { verifySigned } from '@/lib/signed'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  const limit = hit(`email-verify:${clientKey(request)}`, 30, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  const code = typeof body?.code === 'string' ? body.code.replace(/\D/g, '') : ''
  if (!verifySigned('email-change', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }
  if (code.length !== 6) return json({ status: 'error', error: 'code_invalid' }, 400)

  try {
    const { email } = await confirmEmailChange(user.id, c, code)
    return json({ status: 'email_changed', email })
  } catch (err) {
    return errorResponse(err, 'api/account/email/verify')
  }
}
