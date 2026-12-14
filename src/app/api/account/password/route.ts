/* ============================================================================
 * My Account → change password.
 *
 *   POST { currentPassword, newPassword, confirmPassword }
 *
 * Checked here, not in the browser: the current password must be right, the
 * new one must follow the shop's rule (8+ characters, a letter and a number)
 * and be typed the same twice, and it must differ from the current one.
 * On success every OTHER signed-in device is signed out; this browser stays
 * signed in, and the customer gets the "your password was changed" email.
 * Rate-limited per connection and per account against guessing.
 * ========================================================================== */

import { cookies } from 'next/headers'
import { changePassword } from '@/lib/auth/account'
import { errorResponse, json, readJson } from '@/lib/auth/code-http'
import { SESSION_COOKIE, getCurrentUser } from '@/lib/auth/session'
import { clientKey, hit } from '@/lib/rate-limit'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)

  const perConnection = hit(`password-change:${clientKey(request)}`, 10, 15 * 60)
  const perAccount = hit(`password-change-user:${user.id}`, 10, 15 * 60)
  const limit = !perConnection.ok ? perConnection : perAccount
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const current = typeof body?.currentPassword === 'string' ? body.currentPassword : ''
  const next = typeof body?.newPassword === 'string' ? body.newPassword : ''
  const confirm = typeof body?.confirmPassword === 'string' ? body.confirmPassword : ''

  const fields: Record<string, string> = {}
  if (!current) fields.currentPassword = 'password_required'
  if (next.length < 8) fields.newPassword = 'password_short'
  else if (next.length > 200) fields.newPassword = 'password_too_long'
  else if (!/\p{L}/u.test(next) || !/\d/.test(next)) fields.newPassword = 'password_letter_number'
  else if (next === current) fields.newPassword = 'password_same'
  if (!fields.newPassword && next !== confirm) fields.confirmPassword = 'password_mismatch'
  if (Object.keys(fields).length) return json({ status: 'error', error: 'invalid', fields }, 422)

  try {
    const keep = (await cookies()).get(SESSION_COOKIE)?.value
    const result = await changePassword(user.id, current, next, keep)
    return json({ status: 'changed', otherSessionsRevoked: result.otherSessionsRevoked })
  } catch (err) {
    const res = errorResponse(err, 'api/account/password')
    /* A wrong current password belongs under that field. */
    const data = (await res.clone().json().catch(() => null)) as { error?: string } | null
    if (data?.error === 'wrong_password') {
      return json({ status: 'error', error: 'invalid', fields: { currentPassword: 'wrong_password' } }, 400)
    }
    return res
  }
}
