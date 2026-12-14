/* ============================================================================
 * Shared glue for the routes that send and check 6-digit codes: sign-up,
 * sign-in confirmation and email change.
 *
 *   · errors become the short codes the pages translate (email_taken,
 *     code_invalid, code_expired, code_too_many, code_wait, …)
 *   · the email is sent, and a failure is reported as email_send_failed
 *   · in development (EMAIL_PROVIDER=log) the code is returned as devCode
 * ========================================================================== */

import { devMailMode } from '@/lib/email'
import type { TemplateKey } from '@/lib/email-templates'
import { OTP_RESEND_COOLDOWN_SECONDS, OTP_TTL_SECONDS, OtpError } from './otp'
import { AccountError } from './account'

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Email a code. False when it could not be delivered. */
export async function sendCode(
  template: Extract<TemplateKey, 'auth_verification' | 'auth_email_change'>,
  to: string,
  locale: string | null | undefined,
  code: string,
  name: string,
): Promise<boolean> {
  try {
    const { sendTemplate } = await import('@/lib/mailer')
    const result = await sendTemplate(template, {
      to,
      locale,
      vars: { code, minutes: Math.round(OTP_TTL_SECONDS / 60), customer_name: name },
    })
    if (result.status === 'sent') return true
    /* Written to the outbox / terminal: delivered, for development. */
    if (result.status === 'logged') return devMailMode()
    return false
  } catch (err) {
    console.error('[auth] code email failed', err)
    return false
  }
}

/** What the browser gets after a code went out. */
export function codeSent(extra: { c: string; sig: string; email: string; code: string }) {
  return json({
    status: 'code_sent',
    c: extra.c,
    sig: extra.sig,
    email: extra.email,
    ttlSeconds: OTP_TTL_SECONDS,
    resendAfter: OTP_RESEND_COOLDOWN_SECONDS,
    /* Development only (EMAIL_PROVIDER=log): finish the flow without an inbox. */
    ...(devMailMode() ? { devCode: extra.code } : {}),
  })
}

const CODE_MAP: Record<string, [string, number]> = {
  EMAIL_TAKEN: ['email_taken', 409],
  PHONE_TAKEN: ['phone_taken', 409],
  INVALID_CODE: ['code_invalid', 400],
  EXPIRED: ['code_expired', 400],
  TOO_MANY_ATTEMPTS: ['code_too_many', 429],
  COOLDOWN: ['code_wait', 429],
  RATE_LIMITED: ['too_many_requests', 429],
  NOT_FOUND: ['code_not_found', 400],
  PENDING_PAYLOAD_MISSING: ['code_not_found', 400],
  WRONG_PASSWORD: ['wrong_password', 400],
  SAME_EMAIL: ['same_email', 400],
  NO_PENDING_EMAIL: ['code_not_found', 400],
  ACCOUNT_DISABLED: ['account_disabled', 403],
}

/** OtpError / AccountError → { status:'error', error:'code_…' }. Anything else is a 500. */
export function errorResponse(err: unknown, where: string) {
  if (err instanceof OtpError || err instanceof AccountError) {
    const [code, status] = CODE_MAP[err.code] ?? ['generic', 400]
    const field = code === 'email_taken' || code === 'same_email' ? 'email' : code === 'phone_taken' ? 'phone' : undefined
    return json(
      {
        status: 'error',
        error: code,
        ...(field ? { fields: { [field]: code } } : {}),
        ...(err.retryAfterSeconds ? { retryAfter: err.retryAfterSeconds } : {}),
      },
      status,
    )
  }
  console.error(`[${where}] failed`, err)
  return json({ status: 'error', error: 'generic' }, 500)
}

export const meta = (request: Request) => ({
  userAgent: request.headers.get('user-agent'),
  ip: request.headers.get('x-forwarded-for'),
})
