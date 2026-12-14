/* POST /api/auth/login/resend { c, sig } — a new sign-in confirmation code
   (30 s apart; the old one stops working). */

import { codeSent, errorResponse, json, readJson, sendCode } from '@/lib/auth/code-http'
import { resendOtp } from '@/lib/auth/otp'
import { clientKey, hit } from '@/lib/rate-limit'
import { sign, verifySigned } from '@/lib/signed'

export async function POST(request: Request) {
  const limit = hit(`login-resend:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  const c = typeof body?.c === 'string' ? body.c : ''
  if (!verifySigned('login-code', c, String(body?.sig ?? ''))) {
    return json({ status: 'error', error: 'code_not_found' }, 400)
  }
  try {
    const issued = await resendOtp(c, 'EMAIL_CHANGE')
    if ((issued.payload as { kind?: string }).kind !== 'login') {
      return json({ status: 'error', error: 'code_not_found' }, 400)
    }
    const { db } = await import('@/db')
    const { users } = await import('@/db/schema')
    const { eq } = await import('drizzle-orm')
    const [u] = await db
      .select({ firstName: users.firstName, locale: users.locale })
      .from(users)
      .where(eq(users.id, String((issued.payload as { userId?: string }).userId)))
      .limit(1)
    if (!(await sendCode('auth_email_change', issued.email, u?.locale, issued.code, u?.firstName ?? ''))) {
      return json({ status: 'error', error: 'email_send_failed' }, 502)
    }
    return codeSent({ c: issued.id, sig: sign('login-code', issued.id), email: issued.email, code: issued.code })
  } catch (err) {
    return errorResponse(err, 'api/auth/login/resend')
  }
}
