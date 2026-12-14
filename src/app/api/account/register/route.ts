/* ============================================================================
 * POST /api/account/register — sign-up, step 1.
 *
 * Checks the form (the same rules the browser ran), the bot guards (hidden
 * honeypot, signed form-opened time ≥ 3 s, a per-IP limit), that the email
 * has no confirmed account, then parks the details on a 6-digit code and
 * emails it. Nothing is created until the code is confirmed, and the
 * marketing tick stays a wish until then.
 *
 * "Wrong email? Change it" calls this again with the same details, the new
 * email and `previous: { c, sig }`: the old code stops working.
 *
 * With Admin → Settings → "New accounts confirm their email with a code"
 * switched off, the account is created and signed in at once.
 * ========================================================================== */

import { checkFormToken } from '@/lib/auth/form-token'
import { codeSent, errorResponse, json, meta, readJson, sendCode } from '@/lib/auth/code-http'
import { assertIdentityAvailable, issueRegistrationOtp, type PendingRegistration } from '@/lib/auth/otp'
import { validateRegistration } from '@/lib/auth/register-form'
import { readCartToken, setSessionCookie } from '@/lib/auth/session'
import { clientKey, hit } from '@/lib/rate-limit'
import { getSetting } from '@/lib/settings'
import { sign, verifySigned } from '@/lib/signed'

const LOCALES = ['en', 'el', 'ru'] as const

export async function POST(request: Request) {
  const limit = hit(`register:${clientKey(request)}`, 10, 10 * 60)
  if (!limit.ok) return json({ status: 'error', error: 'too_many_requests', retryAfter: limit.retryAfterSeconds }, 429)

  const body = await readJson(request)
  if (!body) return json({ status: 'error', error: 'generic' }, 400)

  /* A field people never see. Anything typed there was typed by a script. */
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return json({ status: 'error', error: 'form_rejected' }, 400)
  }

  const previous = body.previous as { c?: unknown; sig?: unknown } | undefined
  const previousId =
    previous && typeof previous.c === 'string' && verifySigned('register', previous.c, String(previous.sig ?? ''))
      ? previous.c
      : null
  /* A first submit must show the form was open for a few seconds; a change
     of email from the code screen already passed that check. */
  if (!previousId) {
    const form = checkFormToken(body.formToken)
    if (form !== 'ok') return json({ status: 'error', error: form }, 422)
  }

  const { errors, clean } = validateRegistration({
    fullName: String(body.fullName ?? ''),
    email: String(body.email ?? ''),
    phone: String(body.phone ?? ''),
    password: String(body.password ?? ''),
    confirmPassword: String(body.confirmPassword ?? ''),
    marketingConsent: body.marketingConsent === true,
    acceptTerms: body.acceptTerms === true,
  })
  if (!clean) return json({ status: 'error', error: 'invalid', fields: errors }, 422)

  const locale = LOCALES.includes(body.locale as (typeof LOCALES)[number]) ? (body.locale as string) : 'en'
  const input = { ...clean, locale: locale as (typeof LOCALES)[number], address: undefined }

  try {
    /* ------------------------------------------- codes switched off --- */
    if (!(await getSetting('require_email_code'))) {
      await assertIdentityAvailable(input.email, input.phone)
      const { hashPassword } = await import('@/lib/auth/password')
      const pending: PendingRegistration = {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
        marketingConsent: input.marketingConsent,
        address: null,
        locale,
      }
      const guestToken = await readCartToken()
      const { createAccount } = await import('@/lib/auth/account')
      const { user, token, expiresAt } = await createAccount(pending, meta(request), { emailConfirmed: false })
      await setSessionCookie(token, expiresAt)
      await mergeGuest(guestToken, user.id)
      return json({ status: 'registered' })
    }

    /* ------------------------------------------------ with a code ----- */
    const { id, code } = await issueRegistrationOtp(input, { previousId })
    const sent = await sendCode('auth_verification', input.email, locale, code, input.firstName)
    if (!sent) {
      /* Nothing went out, so nothing should count against them: drop the
         row, and the next try is not told to wait. */
      const [{ db }, { otpCodes }, { eq }] = await Promise.all([
        import('@/db'),
        import('@/db/schema'),
        import('drizzle-orm'),
      ])
      await db.delete(otpCodes).where(eq(otpCodes.id, id))
      return json({ status: 'error', error: 'email_send_failed' }, 502)
    }
    return codeSent({ c: id, sig: sign('register', id), email: input.email, code })
  } catch (err) {
    return errorResponse(err, 'api/account/register')
  }
}

async function mergeGuest(guestToken: string | null, userId: string) {
  if (!guestToken) return
  const [{ mergeGuestCart }, { mergeGuestViews }] = await Promise.all([import('@/lib/cart'), import('@/lib/views')])
  await mergeGuestCart(guestToken, userId).catch((err) => console.error('[register] cart merge failed', err))
  await mergeGuestViews(guestToken, userId).catch((err) => console.error('[register] view merge failed', err))
}
