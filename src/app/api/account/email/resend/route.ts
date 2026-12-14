/* POST /api/account/email/resend { c, sig } — a new code for a waiting email
   change (30 s apart; the old code stops working). */

import { codeSent, errorResponse, json, readJson, sendCode } from '@/lib/auth/code-http'
import { resendOtp } from '@/lib/auth/otp'
import { getCurrentUser } from '@/lib/auth/session'
import { clientKey, hit } from '@/lib/rate-limit'
import { sign, verifySigned } from '@/lib/signed'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ status: 'error', error: 'signed_out' }, 401)
  const limit = hit(`email-resend:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  if (!verifySigned('email-change', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }

  try {
    /* Make sure the row is this customer's before a new code goes out. */
    const { db } = await import('@/db')
    const { otpCodes, users } = await import('@/db/schema')
    const { eq } = await import('drizzle-orm')
    const [row] = await db.select({ payload: otpCodes.pendingPayload }).from(otpCodes).where(eq(otpCodes.id, c)).limit(1)
    const payload = row?.payload as { userId?: string; kind?: string } | null
    if (payload?.userId !== user.id || payload.kind !== 'change') {
      return json({ status: 'error', error: 'code_not_found' }, 400)
    }
    const issued = await resendOtp(c, 'EMAIL_CHANGE')
    const [me] = await db.select({ locale: users.locale }).from(users).where(eq(users.id, user.id)).limit(1)
    if (!(await sendCode('auth_email_change', issued.email, me?.locale, issued.code, user.firstName))) {
      return json({ status: 'error', error: 'email_send_failed' }, 502)
    }
    return codeSent({ c: issued.id, sig: sign('email-change', issued.id), email: issued.email, code: issued.code })
  } catch (err) {
    return errorResponse(err, 'api/account/email/resend')
  }
}
